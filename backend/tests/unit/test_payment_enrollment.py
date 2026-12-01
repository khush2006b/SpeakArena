"""Regression tests: paid students must always end up enrolled.

All external dependencies (DB, Redis, Razorpay SDK) are mocked.
"""

from __future__ import annotations

import hashlib
import json
import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.models.enums import EnrollmentStatus, PaymentStatus
from app.modules.payment.service import EnrollmentService, PaymentService, WebhookService


def _payment(status: str = PaymentStatus.CREATED) -> MagicMock:
    payment = MagicMock()
    payment.id = uuid.uuid4()
    payment.student_id = uuid.uuid4()
    payment.course_id = uuid.uuid4()
    payment.status = status
    return payment


async def _deliver(service: WebhookService, body: bytes, event_id: str | None = None):
    with patch.object(service._razorpay, "verify_webhook_signature", return_value=True):
        return await service.handle(body, "sig", event_id=event_id)


@pytest.mark.unit
class TestWebhookEventKey:
    @pytest.mark.asyncio
    async def test_uses_event_id_header(self, mock_db, mock_redis) -> None:
        await _deliver(WebhookService(mock_db, mock_redis), b'{"event": "x"}', "evt_1")
        assert mock_redis.set.call_args[0][0] == "webhook:seen:evt_1"

    @pytest.mark.asyncio
    async def test_without_header_different_events_get_different_keys(
        self, mock_db, mock_redis
    ) -> None:
        service = WebhookService(mock_db, mock_redis)
        bodies = [json.dumps({"event": "x", "n": n}).encode() for n in (1, 2)]
        for body in bodies:
            await _deliver(service, body)
        keys = [call[0][0] for call in mock_redis.set.call_args_list]
        assert keys == [f"webhook:seen:{hashlib.sha256(b).hexdigest()}" for b in bodies]

    @pytest.mark.asyncio
    async def test_failed_commit_releases_lock(self, mock_db, mock_redis) -> None:
        service = WebhookService(mock_db, mock_redis)
        mock_db.commit.side_effect = RuntimeError("db down")
        with patch.object(service, "_handle_order_paid", AsyncMock(return_value={})):
            with pytest.raises(RuntimeError):
                await _deliver(service, b'{"event": "order.paid"}', "evt_2")
        mock_redis.delete.assert_awaited_once_with("webhook:seen:evt_2")


@pytest.mark.unit
class TestWebhookHandlers:
    @pytest.mark.asyncio
    async def test_order_paid_runs_capture_flow(self, mock_db, mock_redis) -> None:
        service = WebhookService(mock_db, mock_redis)
        with patch.object(
            service, "_handle_payment_captured", AsyncMock(return_value={"status": "success"})
        ) as captured:
            result = await _deliver(service, b'{"event": "order.paid"}', "evt_3")
        captured.assert_awaited_once()
        assert result == {"status": "success"}

    @pytest.mark.asyncio
    async def test_late_failed_event_keeps_captured_status(self, mock_db, mock_redis) -> None:
        service = WebhookService(mock_db, mock_redis)
        payment = _payment(PaymentStatus.CAPTURED)
        with patch.object(
            service._payment_repo, "get_by_order_id", AsyncMock(return_value=payment)
        ):
            result = await service._handle_payment_failed(
                {"payload": {"payment": {"entity": {"order_id": "order_1"}}}}
            )
        assert result["reason"] == "already_settled"
        assert payment.status == PaymentStatus.CAPTURED


@pytest.mark.unit
class TestRenewal:
    @pytest.mark.asyncio
    async def test_expired_enrollment_is_reactivated(self, mock_db) -> None:
        payment = _payment(PaymentStatus.CAPTURED)
        existing = MagicMock()
        existing.status = EnrollmentStatus.ACTIVE
        existing.expires_at = datetime.now(timezone.utc) - timedelta(days=1)
        result = MagicMock()
        result.scalar_one_or_none.return_value = existing
        result.one_or_none.return_value = None
        mock_db.execute.return_value = result
        mock_db.add = MagicMock()

        service = EnrollmentService(mock_db)
        service._enrollment_repo = AsyncMock()
        service._notif_repo = AsyncMock()
        await service.grant_access(payment)

        assert existing.payment_id == payment.id
        assert existing.expires_at > datetime.now(timezone.utc) + timedelta(days=29)


@pytest.mark.unit
class TestVerifyReplay:
    @pytest.mark.asyncio
    async def test_captured_payment_is_not_granted_again(
        self, mock_db, mock_redis, mock_student_user
    ) -> None:
        service = PaymentService(mock_db, mock_redis, mock_student_user)
        payment = _payment(PaymentStatus.CAPTURED)
        payment.student_id = mock_student_user.id
        with patch.object(
            service._payment_repo, "get_by_order_id", AsyncMock(return_value=payment)
        ), patch.object(
            service._razorpay, "verify_payment_signature", return_value=True
        ), patch.object(EnrollmentService, "grant_access", AsyncMock()) as grant:
            result = await service.verify_payment("order_1", "pay_1", "sig")
        grant.assert_not_awaited()
        assert result["status"] == PaymentStatus.CAPTURED
