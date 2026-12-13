import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./components/Layout/Navbar";
import BottomNav from "./components/Layout/BottomNav";
import ProtectedRoute from "./components/ProtectedRoute";
import Landing from "./components/Landing";
import PreAuth from "./pages/PreAuth";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ArtistLogin from "./pages/ArtistLogin";
import ArtistSignup from "./pages/ArtistSignup";
import LinkMobile from "./pages/LinkMobile";
import Home from "./pages/Home";
import Account from "./pages/Account";
import Orders from "./pages/Orders";
import OrderDetails from "./pages/OrderDetails";
import Search from "./pages/Search";
import ArtistProfile from "./pages/ArtistProfile";
import PreBooking from "./pages/PreBooking";
import ArtistDashboard from "./pages/artist/Dashboard";
import ArtistPortfolio from "./pages/artist/Portfolio";
import ArtistSlots from "./pages/artist/Slots";
import ArtistWallet from "./pages/artist/Wallet";
import ArtistHub from "./pages/artist/ArtistHub";
import ArtistOrderDetails from "./pages/artist/ArtistOrderDetails";
import Analytics from "./pages/artist/Analytics";
import Reviews from "./pages/artist/Reviews";
import Inventory from "./pages/artist/Inventory";
import EditProfile from "./pages/artist/EditProfile";
import ArtistOnboarding from "./pages/artist/onboarding/ArtistOnboarding";
import PendingVerification from "./pages/artist/PendingVerification";
import ArtistGate from "./components/ArtistGate";
import Settings from "./pages/Settings";
import Addresses from "./pages/Addresses";
import Profile from "./pages/Profile";
import Notifications from "./pages/Notifications";
import Coupons from "./pages/Coupons";
import Support from "./pages/Support";
import About from "./pages/About";
import Terms from "./pages/Terms";
import { useAuthStore } from "./store/authStore";
import Pay from "./components/Pay";
import Success from "./components/Success";
import Privacy from "./components/Privacy";
import TrackOrder from "./pages/TrackOrder";
import PaymentFailed from "./pages/PaymentFailed";
import MyTickets from "./pages/support/MyTickets";
import TicketDetails from "./pages/support/TicketDetails";
import { InstallBanner } from "./pwa/InstallApp";
import UpdatePrompt from "./pwa/UpdatePrompt";
import BirthdayComebackPlan from "./components/Yash";
import BirthdaySurprise from "./components/Yash";
import Birthday3D from "./components/Yash";

function AppLayout({ children }) {
  return (
    <div className="min-h-screen bg-surface">
      <Navbar />
      {/* bottom padding keeps content clear of the phone tab bar */}
      <main className="pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
      <BottomNav />
    </div>
  );
}

/** Artist-only page: logged-in artist, onboarded + verified (ArtistGate), standard layout. */
function artistPage(element) {
  return (
    <ProtectedRoute requireRole="artist">
      <ArtistGate>
        <AppLayout>{element}</AppLayout>
      </ArtistGate>
    </ProtectedRoute>
  );
}

function App() {
  const { token, role } = useAuthStore();

  return (
    <BrowserRouter>
      <UpdatePrompt />
      <InstallBanner />
      <Routes>
        <Route 
          path="/" 
          element={
            token 
              ? (role === 'artist' ? <Navigate to="/artist/dashboard" replace /> : <Navigate to="/home" replace />)
              : <Landing />
          } 
        />
        <Route path="/preauth" element={<PreAuth />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/link-mobile" element={<LinkMobile />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/pay" element={<Pay />} />
        <Route path="/success" element={<Success />} />
        <Route path="/failed" element={<PaymentFailed />} />
        <Route path="/track/:id" element={<TrackOrder />} />
        <Route path="/track/:id/:token" element={<TrackOrder />} />
        <Route path="/artist/login" element={<ArtistLogin />} />
        <Route path="/artist/signup" element={<ArtistSignup />} />
        <Route path="/artist/link-mobile" element={<LinkMobile />} />
        <Route path="/birthday" element={<Birthday3D />} />
        
        <Route
          path="/home"
          element={
            <AppLayout>
              <Home />
            </AppLayout>
          }
        />
        
        {/* Shop / cart / wishlist hidden until checkout is ready */}
        <Route path="/shop" element={<Navigate to="/home" replace />} />
        <Route path="/cart" element={<Navigate to="/home" replace />} />
        <Route path="/wishlist" element={<Navigate to="/home" replace />} />
        <Route path="/recently-viewed" element={<Navigate to="/home" replace />} />

        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Account />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Orders />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/orders/:id"
          element={
            <ProtectedRoute>
              <AppLayout>
                <OrderDetails />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/search"
          element={
            <AppLayout>
              <Search />
            </AppLayout>
          }
        />
        
        <Route
          path="/artist/onboarding"
          element={
            <ProtectedRoute requireRole="artist">
              <ArtistOnboarding />
            </ProtectedRoute>
          }
        />

        <Route
          path="/artist/pending"
          element={
            <ProtectedRoute requireRole="artist">
              <PendingVerification />
            </ProtectedRoute>
          }
        />

        <Route
          path="/artist/dashboard"
          element={
            <ProtectedRoute requireRole="artist">
              <ArtistGate>
                <AppLayout>
                  <ArtistDashboard />
                </AppLayout>
              </ArtistGate>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/artist/portfolio"
          element={
            <ProtectedRoute requireRole="artist">
              <AppLayout>
                <ArtistPortfolio />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/artist/slots"
          element={
            <ProtectedRoute requireRole="artist">
              <ArtistGate>
                <AppLayout>
                  <ArtistSlots />
                </AppLayout>
              </ArtistGate>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/artist/wallet"
          element={
            <ProtectedRoute requireRole="artist">
              <ArtistGate>
                <AppLayout>
                  <ArtistWallet />
                </AppLayout>
              </ArtistGate>
            </ProtectedRoute>
          }
        />

        <Route path="/artist/profile" element={artistPage(<ArtistHub />)} />
        <Route path="/artist/orders/:id" element={artistPage(<ArtistOrderDetails />)} />
        <Route path="/artist/analytics" element={artistPage(<Analytics />)} />
        <Route path="/artist/reviews" element={artistPage(<Reviews />)} />
        <Route path="/artist/inventory" element={artistPage(<Inventory />)} />
        <Route path="/artist/edit-profile" element={artistPage(<EditProfile />)} />
        <Route path="/artist/notifications" element={artistPage(<Notifications />)} />

        <Route
          path="/artist/:id"
          element={
            <AppLayout>
              <ArtistProfile />
            </AppLayout>
          }
        />
        
        <Route
          path="/booking/:artistId"
          element={
            <ProtectedRoute>
              <AppLayout>
                <PreBooking />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/account/settings"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Settings />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/account/addresses"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Addresses />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/account/edit"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Profile />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/notifications"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Notifications />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/coupons"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Coupons />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/support"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Support />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/support/tickets"
          element={
            <ProtectedRoute>
              <AppLayout>
                <MyTickets />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/support/tickets/:ticketId"
          element={
            <ProtectedRoute>
              <AppLayout>
                <TicketDetails />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/about"
          element={
            <AppLayout>
              <About />
            </AppLayout>
          }
        />
        
        <Route
          path="/terms"
          element={
            <AppLayout>
              <Terms />
            </AppLayout>
          }
        />
        
        <Route
          path="/privacy"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Privacy />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        {/* Duplicate recently-viewed route removed — redirects to /home above */}
        
        <Route 
          path="*" 
          element={
            <Navigate 
              to={token ? (role === 'artist' ? "/artist/dashboard" : "/home") : "/"} 
              replace 
            />
          } 
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
