import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ToastProvider } from "./hooks/useToast";
import TripLayout from "./layouts/TripLayout";
import HomePage from "./pages/HomePage";
import CreateTripPage from "./pages/CreateTripPage";
import JoinPage from "./pages/JoinPage";
import DashboardPage from "./pages/DashboardPage";
import ExpensesPage from "./pages/ExpensesPage";
import ExpenseDetailPage from "./pages/ExpenseDetailPage";
import ExpenseFormPage from "./pages/ExpenseFormPage";
import BalancesPage from "./pages/BalancesPage";
import SettlePage from "./pages/SettlePage";
import ActivityPage from "./pages/ActivityPage";
import MembersPage from "./pages/MembersPage";
import MemberPage from "./pages/MemberPage";
import StatsPage from "./pages/StatsPage";
import SettingsPage from "./pages/SettingsPage";
import { ErrorState } from "./components/ui";
export default function App() {
	return <ToastProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/create" element={<CreateTripPage />} />
          <Route path="/join/:token" element={<JoinPage />} />
          <Route path="/t/:tripId" element={<TripLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route path="expenses/new" element={<ExpenseFormPage />} />
            <Route path="expenses/:eid" element={<ExpenseDetailPage />} />
            <Route path="expenses/:eid/edit" element={<ExpenseFormPage />} />
            <Route path="balances" element={<BalancesPage />} />
            <Route path="settle" element={<SettlePage />} />
            <Route path="activity" element={<ActivityPage />} />
            <Route path="members" element={<MembersPage />} />
            <Route path="members/:mid" element={<MemberPage />} />
            <Route path="stats" element={<StatsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<ErrorState error={{
		code: "NOT_FOUND",
		message: "Page not found.",
		status: 404,
		name: "ApiError"
	}} />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>;
}
