import { Metadata } from "next";
import dynamic from "next/dynamic";
import { FinanceHeader } from "@/features/teacher/components/finance/FinanceHeader";
import { FinanceKPIs } from "@/features/teacher/components/finance/FinanceKPIs";
import { BusinessInsights } from "@/features/teacher/components/finance/BusinessInsights";
import GeographicalMap from "@/features/teacher/components/finance/GeographicalMap";
import TransactionTable from "@/features/teacher/components/finance/TransactionTable";
import TransactionDrawer from "@/features/teacher/components/finance/TransactionDrawer";

const RevenueCharts = dynamic(() => import("@/features/teacher/components/finance/RevenueCharts"));
const PaymentDistribution = dynamic(() => import("@/features/teacher/components/finance/PaymentDistribution"));

export const metadata: Metadata = {
  title: "Revenue & Payments",
  description: "Enterprise financial analytics, transactions, and revenue tracking.",
};

export default function FinancePage() {
  return (
    <div className="mx-auto w-full py-8 pb-24 space-y-8 min-h-screen flex flex-col">
      <FinanceHeader />
      <FinanceKPIs />
      <BusinessInsights />
      
      {/* Chart Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <RevenueCharts />
        </div>
        <div>
          <PaymentDistribution />
        </div>
      </div>

      <GeographicalMap />

      <TransactionTable />

      <TransactionDrawer />
    </div>
  );
}
