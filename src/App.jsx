import {
  Navigate,
  Route,
  Routes,
} from 'react-router-dom'

import { PublicLayout } from './components/Layout'

import GuestRoute from './components/auth/GuestRoute'
import OnboardingRoute from './components/auth/OnboardingRoute'
import ProtectedRoute from './components/ProtectedRoute'

import {
  Home,
  About,
  Services,
  Blog,
  Help,
  Contact,
  Legal,
  NotFound,
} from './pages/PublicPages'

import {
  Internships,
  InternshipDetail,
} from './pages/InternshipPages'

import {
  Pricing,
  Checkout,
  PaymentResult,
} from './pages/PricingPages'

import {
  StudentDashboard,
  StudentApplications,
  Saved,
  Billing,
  AdminDashboard,
  GenericDashboardPage,
} from './pages/Dashboards'
import EmployerDashboard from './pages/EmployerDashboard'
import PostInternship from './pages/PostInternship'

import StudentSignup from './pages/auth/StudentSignup'
import EmployerSignup  from './pages/auth/EmployerSignup'
import LoginPage from './pages/auth/LoginPage'
import VerifyEmail from './pages/auth/VerifyEmail'
import AuthCallback from './pages/auth/AuthCallback'
import ForgotPassword from './pages/auth/ForgotPassword'
import ResetPassword from './pages/auth/ResetPassword'
import Unauthorized from './pages/auth/Unauthorized'
import AccountSuspended from './pages/auth/AccountSuspended'

import StudentOnboarding from './pages/onboarding/StudentOnboarding'
import EmployerOnboarding from './pages/onboarding/EmployerOnboarding'
import EmployerListings from './pages/EmployerListings'
import Applicants from './pages/Applicants'
import AdminInternships from './pages/AdminInternships'
import AdminEmployers from './pages/AdminEmployers'
import AdminStudents from './pages/AdminStudents'
import EditInternship from './pages/EditInternship'
import EmployerAnalytics from './pages/EmployerAnalytics'
import Notifications from './pages/Notifications'
import StudentInterviews from './pages/StudentInterviews'
import StudentProfile from './pages/StudentProfile'
import EmployerSettings from './pages/EmployerSettings'
import AdminAuditLogs from './pages/AdminAuditLogs'
import AdminReports from './pages/AdminReports';
import AdminPlatformSettings from './pages/AdminPlatformSettings';
import {
  PublicInternshipAccessGate,
} from './components/PublicInternshipAccessGate';


function PublicPage({ children }) {
  return (
    <PublicLayout>
      {children}
    </PublicLayout>
  )
}

export default function App() {
  return (
    <Routes>
      {/* =====================================================
          PUBLIC WEBSITE
      ===================================================== */}

      <Route
        path="/"
        element={
          <PublicPage>
            <Home />
          </PublicPage>
        }
      />

      <Route
        path="/about"
        element={
          <PublicPage>
            <About />
          </PublicPage>
        }
      />

      <Route
        path="/services"
        element={
          <PublicPage>
            <Services />
          </PublicPage>
        }
      />

      <Route
  path="/internships"
  element={
    <PublicPage>
      <PublicInternshipAccessGate>
        <Internships />
      </PublicInternshipAccessGate>
    </PublicPage>
  }
/>

      <Route
  path="/internships/:id"
  element={
    <PublicPage>
      <PublicInternshipAccessGate>
        <InternshipDetail />
      </PublicInternshipAccessGate>
    </PublicPage>
  }
/>

      <Route
        path="/pricing"
        element={
          <PublicPage>
            <Pricing />
          </PublicPage>
        }
      />

      <Route
        path="/contact"
        element={
          <PublicPage>
            <Contact />
          </PublicPage>
        }
      />

      <Route
        path="/blog"
        element={
          <PublicPage>
            <Blog />
          </PublicPage>
        }
      />

      <Route
        path="/help"
        element={
          <PublicPage>
            <Help />
          </PublicPage>
        }
      />

      <Route
        path="/privacy"
        element={
          <PublicPage>
            <Legal type="Privacy Policy" />
          </PublicPage>
        }
      />

      <Route
        path="/terms"
        element={
          <PublicPage>
            <Legal type="Terms and Conditions" />
          </PublicPage>
        }
      />

      <Route
        path="/refund"
        element={
          <PublicPage>
            <Legal type="Refund Policy" />
          </PublicPage>
        }
      />

      {/* =====================================================
          GUEST-ONLY AUTHENTICATION
      ===================================================== */}

      <Route element={<GuestRoute />}>
        <Route
          path="/signup/student"
          element={
            <PublicPage>
              <StudentSignup />
            </PublicPage>
          }
        />

        <Route
          path="/signup/employer"
          element={<EmployerSignup />}
        />
  
        <Route
          path="/login"
          element={
            <PublicPage>
              <LoginPage />
            </PublicPage>
          }
        />

        <Route
          path="/login/student"
          element={
            <PublicPage>
              <LoginPage expectedRole="student" />
            </PublicPage>
          }
        />

        <Route
          path="/login/employer"
          element={
            <PublicPage>
              <LoginPage expectedRole="employer" />
            </PublicPage>
          }
        />

        <Route
          path="/login/admin"
          element={
            <PublicPage>
              <LoginPage expectedRole="admin" />
            </PublicPage>
          }
        />

        <Route
          path="/forgot-password"
          element={
            <PublicPage>
              <ForgotPassword />
            </PublicPage>
          }
        />
      </Route>

      {/* Old signup URL redirect */}
      <Route
        path="/signup"
        element={
          <Navigate
            to="/signup/student"
            replace
          />
        }
      />

      {/* =====================================================
          EMAIL VERIFICATION AND PASSWORD RECOVERY
      ===================================================== */}

      <Route
        path="/verify-email"
        element={
          <PublicPage>
            <VerifyEmail />
          </PublicPage>
        }
      />

      <Route
        path="/auth/callback"
        element={<AuthCallback />}
      />

      <Route
        path="/reset-password"
        element={
          <PublicPage>
            <ResetPassword />
          </PublicPage>
        }
      />

      <Route
        path="/unauthorized"
        element={
          <PublicPage>
            <Unauthorized />
          </PublicPage>
        }
      />

      <Route
        path="/account-suspended"
        element={<AccountSuspended />}
      />

      {/* =====================================================
          STUDENT ONBOARDING
      ===================================================== */}

      <Route
        element={
          <OnboardingRoute role="student" />
        }
      >
        <Route
          path="/onboarding/student"
          element={<StudentOnboarding />}
        />
      </Route>

      {/* =====================================================
          EMPLOYER ONBOARDING
      ===================================================== */}

      <Route
        element={
          <OnboardingRoute role="employer" />
        }
      >
        <Route
          path="/onboarding/employer"
          element={<EmployerOnboarding />}
        />
      </Route>

      {/* =====================================================
          STUDENT DASHBOARD
      ===================================================== */}

      <Route
        element={
          <ProtectedRoute
            allowedRoles={['student']}
          />
        }
      >
        <Route
          path="/student/dashboard"
          element={<StudentDashboard />}
        />

        <Route
          path="/student/applications"
          element={<StudentApplications />}
        />

        <Route
          path="/student/saved"
          element={<Saved />}
        />

        <Route
          path="/student/interviews"
          element={<StudentInterviews />}
        />

        <Route
          path="/student/recommendations"
          element={
            <GenericDashboardPage
              role="student"
              title="Recommended internships"
            />
          }
        />

        <Route
          path="/student/notifications"
          element={<Notifications />}
        />

        <Route
          path="/student/billing"
          element={<Billing />}
        />

        <Route
          path="/student/settings"
          element={<StudentProfile />}
        />

      </Route>

      {/* =====================================================
          EMPLOYER DASHBOARD
      ===================================================== */}

      <Route
        element={
          <ProtectedRoute
            allowedRoles={['employer']}
          />
        }
      >
        <Route
          path="/employer/dashboard"
          element={<EmployerDashboard />}
        />

        <Route
          path="/employer/post"
          element={<PostInternship />}
        />

        <Route
          path="/employer/post-internship"
          element={<PostInternship />}
        />

        <Route
          path="/employer/listings"
          element={<EmployerListings />}
        />

        <Route
          path="/employer/applicants"
          element={<Applicants />}
        />

        <Route
          path="/employer/pipeline"
          element={
            <GenericDashboardPage
              role="employer"
              title="Candidate pipeline"
            />
          }
        />

        <Route
          path="/employer/analytics"
          element={<EmployerAnalytics />}
        />

        <Route
          path="/employer/billing"
          element={
            <GenericDashboardPage
              role="employer"
              title="Subscription and billing"
            />
          }
        />

        <Route
          path="/employer/notifications"
          element={<Notifications />}
        />

        <Route
          path="/employer/listings/:id/edit"
          element={<EditInternship />}
        />

        <Route
          path="/employer/settings"
          element={<EmployerSettings />}
        />

        <Route
          path="/employer/support"
          element={
            <GenericDashboardPage
              role="employer"
              title="Employer support"
            />
          }
        />
      </Route>

      {/* =====================================================
          ADMIN DASHBOARD
      ===================================================== */}

      <Route
        element={
          <ProtectedRoute
            allowedRoles={['admin']}
          />
        }
      >
        <Route
          path="/admin/dashboard"
          element={<AdminDashboard />}
        />

        <Route
          path="/admin/audit-logs"
          element={<AdminAuditLogs />}
          />

        <Route
          path="/admin/students"
          element={<AdminStudents />}
        />

        <Route
          path="/admin/employers"
          element={<AdminEmployers />}
        />    

        <Route
          path="/admin/internships"
          element={<AdminInternships />}
        />

        <Route
          path="/admin/payments"
          element={
            <GenericDashboardPage
              role="admin"
              title="Payments"
            />
          }
        />

        <Route
          path="/admin/reports"
          element={<AdminReports />}
        />

        <Route
          path="/admin/notifications"
          element={<Notifications />}
        />

        <Route
          path="/admin/settings"
          element={<AdminPlatformSettings />}
        s/>
      </Route>

      {/* =====================================================
          PROTECTED CHECKOUT
      ===================================================== */}

      <Route
        element={
          <ProtectedRoute
            allowedRoles={[
              'student',
              'employer',
            ]}
          />
        }
      >
        <Route
          path="/checkout"
          element={
            <PublicPage>
              <Checkout />
            </PublicPage>
          }
        />
      </Route>

      {/* =====================================================
          PAYMENT RESULT
      ===================================================== */}

      <Route
        path="/payment-success"
        element={
          <PublicPage>
            <PaymentResult success />
          </PublicPage>
        }
      />

      <Route
        path="/payment-failed"
        element={
          <PublicPage>
            <PaymentResult success={false} />
          </PublicPage>
        }
      />

      {/* Legacy dashboard URL */}
      <Route
        path="/dashboard"
        element={
          <Navigate
            to="/login"
            replace
          />
        }
      />

      {/* Legacy OTP URL */}
      <Route
        path="/otp"
        element={
          <Navigate
            to="/verify-email"
            replace
          />
        }
      />

      {/* =====================================================
          404
      ===================================================== */}

      <Route
        path="*"
        element={
          <PublicPage>
            <NotFound />
          </PublicPage>
        }
      />
    </Routes>
  )
}