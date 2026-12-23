import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, RequireRole } from "./lib/auth";
import ErrorBoundary from "./components/public/ErrorBoundary";
import PublicLayout from "./layouts/PublicLayout";
import AttendeeLayout from "./layouts/AttendeeLayout";
import OrganizerLayout from "./layouts/OrganizerLayout";
import AdminLayout from "./layouts/AdminLayout";

const Landing = lazy(() => import("./pages/public/Landing"));
const EventDiscovery = lazy(() => import("./pages/public/EventDiscovery"));
const EventDetails = lazy(() => import("./pages/public/EventDetails"));
const Categories = lazy(() => import("./pages/public/Categories"));
const HowItWorks = lazy(() => import("./pages/public/HowItWorks"));
const About = lazy(() => import("./pages/public/About"));
const Contact = lazy(() => import("./pages/public/Contact"));
const HelpCenter = lazy(() => import("./pages/public/LegalPages").then((m) => ({ default: m.HelpCenter })));
const Terms = lazy(() => import("./pages/public/LegalPages").then((m) => ({ default: m.Terms })));
const Privacy = lazy(() => import("./pages/public/LegalPages").then((m) => ({ default: m.Privacy })));
const OrganizerPublicProfile = lazy(() => import("./pages/public/OrganizerPublicProfile"));

const Login = lazy(() => import("./pages/auth/Login"));
const Register = lazy(() => import("./pages/auth/Register"));
const EmailVerification = lazy(() => import("./pages/auth/EmailVerification"));
const PasswordRecovery = lazy(() => import("./pages/auth/PasswordRecovery"));
const ResetPassword = lazy(() => import("./pages/auth/ResetPassword"));
const Checkout = lazy(() => import("./pages/auth/Checkout"));
const PaymentConfirmation = lazy(() => import("./pages/auth/PaymentConfirmation"));
const DigitalTicket = lazy(() => import("./pages/auth/DigitalTicket"));
const NotFound = lazy(() => import("./pages/auth/NotFound"));

const AttDashboard = lazy(() => import("./pages/attendee/Dashboard"));
const MyTickets = lazy(() => import("./pages/attendee/MyTickets"));
const UpcomingEvents = lazy(() => import("./pages/attendee/UpcomingEvents"));
const Following = lazy(() => import("./pages/attendee/Following"));
const SavedEvents = lazy(() => import("./pages/attendee/SavedEvents"));
const BookingHistory = lazy(() => import("./pages/attendee/BookingHistory"));
const ProfileSettings = lazy(() => import("./pages/attendee/ProfileSettings"));
const NotificationCenter = lazy(() => import("./pages/attendee/NotificationCenter"));

const OrgOverview = lazy(() => import("./pages/organizer/Overview"));
const MyEvents = lazy(() => import("./pages/organizer/MyEvents"));
const CreateEvent = lazy(() => import("./pages/organizer/CreateEvent"));
const TicketSetup = lazy(() => import("./pages/organizer/TicketSetup"));
const OrgAttendees = lazy(() => import("./pages/organizer/Attendees"));
const SalesRevenue = lazy(() => import("./pages/organizer/SalesRevenue"));
const OrgSettings = lazy(() => import("./pages/organizer/Settings"));
const GateScanner = lazy(() => import("./pages/organizer/GateScanner"));

const AdmOverview = lazy(() => import("./pages/admin/Overview"));
const UserManagement = lazy(() => import("./pages/admin/UserManagement"));
const OrganizerManagement = lazy(() => import("./pages/admin/OrganizerManagement"));
const AllEvents = lazy(() => import("./pages/admin/AllEvents"));
const EventApproval = lazy(() => import("./pages/admin/EventApproval"));
const Transactions = lazy(() => import("./pages/admin/Transactions"));
const ReportsAnalytics = lazy(() => import("./pages/admin/ReportsAnalytics"));
const AdmNotifications = lazy(() => import("./pages/admin/Notifications"));
const AdmSettings = lazy(() => import("./pages/admin/Settings"));

export default function App() {
  return (
    <AuthProvider>
      <ErrorBoundary>
      <Suspense fallback={<div className="p-10 text-ink-muted">Loading…</div>}>
        <Routes>
          {/* Public site (navbar + footer) */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Landing />} />
            <Route path="/events" element={<EventDiscovery />} />
            <Route path="/events/:id" element={<EventDetails />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/help" element={<HelpCenter />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/organizers/:id" element={<OrganizerPublicProfile />} />
          </Route>

          {/* Standalone screens (own header, no site chrome) */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<EmailVerification />} />
          <Route path="/forgot-password" element={<PasswordRecovery />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/checkout/:eventId" element={<RequireRole roles={["attendee", "organizer", "admin"]}><Checkout /></RequireRole>} />
          <Route path="/payment-confirmation/:ticketCode" element={<RequireRole roles={["attendee", "organizer", "admin"]}><PaymentConfirmation /></RequireRole>} />
          <Route path="/tickets/:ticketCode" element={<RequireRole roles={["attendee", "organizer", "admin"]}><DigitalTicket /></RequireRole>} />

          {/* Attendee */}
          <Route element={<RequireRole roles={["attendee"]}><AttendeeLayout /></RequireRole>}>
            <Route path="/attendee" element={<AttDashboard />} />
            <Route path="/attendee/tickets" element={<MyTickets />} />
            <Route path="/attendee/upcoming" element={<UpcomingEvents />} />
            <Route path="/attendee/saved" element={<SavedEvents />} />
            <Route path="/attendee/following" element={<Following />} />
            <Route path="/attendee/history" element={<BookingHistory />} />
            <Route path="/attendee/profile" element={<ProfileSettings />} />
            <Route path="/notifications" element={<NotificationCenter />} />
          </Route>

          {/* Organizer */}
          <Route element={<RequireRole roles={["organizer", "admin"]}><OrganizerLayout /></RequireRole>}>
            <Route path="/organizer" element={<OrgOverview />} />
            <Route path="/organizer/events" element={<MyEvents />} />
            <Route path="/organizer/events/new" element={<CreateEvent />} />
            <Route path="/organizer/events/:id/edit" element={<CreateEvent />} />
            <Route path="/organizer/tickets" element={<TicketSetup />} />
            <Route path="/organizer/attendees" element={<OrgAttendees />} />
            <Route path="/organizer/sales" element={<SalesRevenue />} />
            <Route path="/organizer/settings" element={<OrgSettings />} />
          </Route>
          <Route path="/organizer/scanner" element={<RequireRole roles={["organizer", "admin"]}><GateScanner /></RequireRole>} />

          {/* Admin */}
          <Route element={<RequireRole roles={["admin"]}><AdminLayout /></RequireRole>}>
            <Route path="/admin" element={<AdmOverview />} />
            <Route path="/admin/users" element={<UserManagement />} />
            <Route path="/admin/organizers" element={<OrganizerManagement />} />
            <Route path="/admin/events" element={<AllEvents />} />
            <Route path="/admin/approval" element={<EventApproval />} />
            <Route path="/admin/transactions" element={<Transactions />} />
            <Route path="/admin/reports" element={<ReportsAnalytics />} />
            <Route path="/admin/notifications" element={<AdmNotifications />} />
            <Route path="/admin/settings" element={<AdmSettings />} />
          </Route>

          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      </ErrorBoundary>
    </AuthProvider>
  );
}
