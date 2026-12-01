"""Enroll students whose Razorpay payment succeeded but is still unsettled here.

Looks at local payments in 'created' or 'failed' state, asks Razorpay whether the
order has a captured payment, and if so runs the normal capture + enrollment flow.

Uses DATABASE_URL and the Razorpay keys from the environment, so point those at
the environment you want to repair.

    python -m scripts.reconcile_payments              # dry run, changes nothing
    python -m scripts.reconcile_payments --apply      # enroll the listed students
    python -m scripts.reconcile_payments --days 60    # look further back
"""

import argparse
import asyncio
import os
import sys
from datetime import datetime, timedelta, timezone

# Make sure app is importable
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import select

import app.models  # noqa: F401  (registers all ORM mappers)
from app.database import AsyncSessionFactory
from app.models.course import Course
from app.models.enums import PaymentStatus
from app.models.payment import Payment
from app.models.user import User
from app.modules.payment.service import RazorpayService, WebhookService


async def reconcile(days: int, apply: bool) -> int:
    since = datetime.now(timezone.utc) - timedelta(days=days)
    razorpay = RazorpayService()

    async with AsyncSessionFactory() as db:
        rows = (
            await db.execute(
                select(Payment.razorpay_order_id, User.email, Course.title)
                .join(User, User.id == Payment.student_id)
                .join(Course, Course.id == Payment.course_id)
                .where(
                    Payment.status.in_([PaymentStatus.CREATED, PaymentStatus.FAILED]),
                    Payment.created_at >= since,
                    Payment.razorpay_order_id.like("order\\_%"),
                )
                .order_by(Payment.created_at)
            )
        ).all()

    print(f"Checking {len(rows)} unsettled payment(s) from the last {days} day(s).")
    found = errors = 0
    seen: set[tuple[str, str]] = set()

    for order_id, email, title in rows:
        try:
            order_payments = await asyncio.to_thread(
                razorpay._client.order.payments, order_id
            )
            captured = next(
                (p for p in order_payments.get("items", []) if p.get("status") == "captured"),
                None,
            )
            if captured is None:
                continue

            found += 1
            print(
                f"PAID  {email} | {title} | {order_id} | {captured['id']} | "
                f"{captured['amount'] / 100:.2f} {captured.get('currency', '')}"
            )
            if (email, title) in seen:
                print("      WARNING: paid more than once for this course; check for a refund.")
            seen.add((email, title))

            if apply:
                # One transaction per payment so one failure does not undo the rest.
                async with AsyncSessionFactory() as db:
                    result = await WebhookService(db, None)._handle_payment_captured(
                        {"payload": {"payment": {"entity": captured}}}
                    )
                    await db.commit()
                print(f"      -> {result}")
        except Exception as exc:
            errors += 1
            print(f"ERROR {email} | {order_id}: {exc!r}")

    print(f"{found} paid but unsettled, {errors} error(s).")
    if found and not apply:
        print("Dry run: nothing changed. Re-run with --apply to enroll them.")
    return 1 if errors else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--days", type=int, default=14)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    sys.exit(asyncio.run(reconcile(args.days, args.apply)))
