import React, { useState } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Wallet, MessageSquare, Users2, Building2, Briefcase } from 'lucide-react';
import { ToastProvider } from './components/Toast';
import SignupWorker from './pages/SignupWorker';
import SignupClient from './pages/SignupClient';
import Login from './pages/Login';
import ClientDashboard from './pages/ClientDashboard';
import WorkerDashboard from './pages/WorkerDashboard';
import TestDashboard from './pages/TestDashboard';

const HomePage = () => {
  const navigate = useNavigate();
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleClientSignup = () => {
    navigate('/signup-client');
  };

  const handleWorkerSignup = () => {
    navigate('/signup-worker');
  };

  const handleAdminLogin = async () => {
    try {
      // Check if admin password is set, if not, initialize with secure default
      let storedAdminData = localStorage.getItem('adminData');
      
      if (!storedAdminData) {
        // First time setup - create secure admin credentials
        const defaultPassword = 'PayDay@2025!';
        const { hashPassword } = await import('./utils/security');
        const { hash, salt } = await hashPassword(defaultPassword);
        
        const adminData = {
          password: hash,
          salt: salt,
          isSecure: true,
          createdAt: new Date().toISOString()
        };
        
        localStorage.setItem('adminData', JSON.stringify(adminData));
        alert(`Admin setup complete!\nDefault password: ${defaultPassword}\nPlease change this password immediately after login.`);
        return;
      }
      
      const adminData = JSON.parse(storedAdminData);
      
      // Verify password securely
      if (adminData.isSecure) {
        const { verifyPassword } = await import('./utils/security');
        const isValid = await verifyPassword(adminPassword, adminData.password, adminData.salt);
        
        if (isValid) {
          setIsAdmin(true);
          setShowAdminModal(false);
          localStorage.setItem('isAdmin', 'true');
          setAdminPassword('');
        } else {
          alert('Incorrect password');
          setAdminPassword('');
        }
      } else {
        // Legacy plain text comparison (for backward compatibility)
        if (adminPassword === adminData.password) {
          setIsAdmin(true);
          setShowAdminModal(false);
          localStorage.setItem('isAdmin', 'true');
          setAdminPassword('');
        } else {
          alert('Incorrect password');
          setAdminPassword('');
        }
      }
    } catch (error) {
      console.error('Admin login error:', error);
      alert('Login failed. Please try again.');
    }
  };

  const handleChangePassword = async () => {
    try {
      if (!newPassword) {
        alert('Please enter a new password');
        return;
      }
      
      // Validate password strength
      const { validatePasswordStrength } = await import('./utils/security');
      const validation = validatePasswordStrength(newPassword);
      
      if (!validation.isValid) {
        alert('Password requirements:\n' + validation.errors.join('\n'));
        return;
      }
      
      // Hash the new password
      const { hashPassword } = await import('./utils/security');
      const { hash, salt } = await hashPassword(newPassword);
      
      const adminData = {
        password: hash,
        salt: salt,
        isSecure: true,
        updatedAt: new Date().toISOString()
      };
      
      localStorage.setItem('adminData', JSON.stringify(adminData));
      alert('Password changed successfully');
      setNewPassword('');
      setShowChangePassword(false);
    } catch (error) {
      console.error('Password change error:', error);
      alert('Failed to change password. Please try again.');
    }
  };

  // Check if admin is already logged in
  React.useEffect(() => {
    const adminStatus = localStorage.getItem('isAdmin');
    if (adminStatus === 'true') {
      setIsAdmin(true);
    }
  }, []);

  return (
    <div className="min-h-screen bg-white">
      {/* Hero Section */}
      <header className="bg-[#EEE8D5] text-[#586E75]" style={{ background: '#EEE8D5' }}>
        <nav className="container mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-2 text-2xl font-bold">
            <Wallet className="h-8 w-8" />
            <span>Pay-Day</span>
          </div>
          <div className="hidden md:flex space-x-8">
            <button onClick={() => scrollToSection('features')} className="hover:text-[#B58900]">Features</button>
            <button onClick={() => scrollToSection('companies')} className="hover:text-[#B58900]">Companies</button>
            <button onClick={() => scrollToSection('cta')} className="hover:text-[#B58900]">Get Started</button>
            <a href="/test-dashboard" className="hover:text-[#B58900]">Test Dashboard</a>
          </div>
          <button 
            onClick={() => scrollToSection('cta')}
            className="bg-[#FDF6E3] text-[#586E75] px-6 py-2 rounded-full font-semibold hover:bg-[#EEE8D5] transition-colors"
            style={{ color: '#586E75' }}
          >
            Get Started
          </button>
          <div className="flex items-center space-x-4">
            <div className="relative">
              <div className="flex items-center space-x-2">
                <span className="text-[#586E75] font-medium">Admin Mode</span>
                <button
                  onClick={() => {
                    if (!isAdmin) {
                      setShowAdminModal(!showAdminModal);
                    } else {
                      setIsAdmin(false);
                      localStorage.removeItem('isAdmin');
                    }
                  }}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#B58900] focus:ring-offset-2 ${
                    isAdmin ? 'bg-[#AC9D57]' : 'bg-[#DC322F]'
                  }`}
                >
                  <span
                    className={`${
                      isAdmin ? 'translate-x-6' : 'translate-x-1'
                    } inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
                  />
                </button>
              </div>
              {showAdminModal && !isAdmin && (
                <div className="absolute right-0 mt-2 w-48 bg-[#FDF6E3] rounded-lg shadow-lg py-2 z-50 animate-fadeIn">
                  <div className="px-4 py-2">
                    <input
                      type="password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter admin password"
                      className="w-full p-2 border border-[#EEE8D5] rounded focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] transition-all"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleAdminLogin();
                        }
                      }}
                    />
                    <div className="flex justify-end space-x-2 mt-2">
                      <button
                        onClick={() => {
                          setShowAdminModal(false);
                          setAdminPassword('');
                        }}
                        className="px-3 py-1 text-sm text-[#586E75] hover:bg-[#EEE8D5] rounded transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleAdminLogin}
                        className="px-3 py-1 text-sm bg-[#AC9D57] text-white rounded hover:bg-[#B58900] transition-colors"
                      >
                        Login
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {isAdmin && (
                <div className="absolute right-0 mt-2 w-48 bg-[#FDF6E3] rounded-lg shadow-lg py-2 z-50 animate-fadeIn">
                  <button
                    onClick={() => {
                      const newPassword = prompt('Enter new admin password:');
                      if (newPassword) {
                        localStorage.setItem('adminPassword', newPassword);
                        alert('Password changed successfully');
                      }
                    }}
                    className="block w-full text-left px-4 py-2 text-[#586E75] hover:bg-[#EEE8D5] transition-colors"
                  >
                    Change Password
                  </button>
                </div>
              )}
            </div>
          </div>
        </nav>

        <div className="container mx-auto px-6 py-20 text-center">
          <h1 className="text-5xl md:text-6xl font-bold mb-8">
            Your Work, Your Worth
          </h1>
          <p className="text-xl md:text-2xl mb-12 max-w-3xl mx-auto text-[#657B83]">
            Connect with top employers and find opportunities that match your skills and pay expectations.
          </p>
          <div className="flex flex-col md:flex-row justify-center gap-4">
            <button 
              onClick={handleClientSignup}
              className="bg-[#FDF6E3] px-8 py-4 rounded-full font-bold text-lg hover:bg-[#EEE8D5] transition-colors flex items-center justify-center"
              style={{ color: '#586E75' }}
            >
              Post a Job <ArrowRight className="ml-2 h-5 w-5" />
            </button>
            <button 
              onClick={handleWorkerSignup}
              className="border-2 border-[#586E75] text-[#586E75] px-8 py-4 rounded-full font-bold text-lg hover:bg-[#EEE8D5] transition-colors"
            >
              Find Work
            </button>
          </div>
        </div>
      </header>

      {/* Features Section */}
      <section className="py-20 bg-[#FDF6E3]" id="features" style={{ backgroundColor: '#FDF6E3' }}>
        <div className="container mx-auto px-6">
          <h2 className="text-4xl font-bold text-center mb-16" style={{ color: '#586E75' }}>Why Choose Pay-Day</h2>
          <div className="grid md:grid-cols-3 gap-12">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ backgroundColor: '#EEE8D5' }}>
                <Users2 className="h-8 w-8" style={{ color: '#586E75' }} />
              </div>
              <h3 className="text-xl font-bold mb-4" style={{ color: '#586E75' }}>Global Opportunities</h3>
              <p className="text-[#657B83]">Access job opportunities from companies worldwide that value your expertise.</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ backgroundColor: '#EEE8D5' }}>
                <CheckCircle2 className="h-8 w-8" style={{ color: '#586E75' }} />
              </div>
              <h3 className="text-xl font-bold mb-4" style={{ color: '#586E75' }}>Verified Employers</h3>
              <p className="text-[#657B83]">Work with confidence knowing all our employers are thoroughly vetted.</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ backgroundColor: '#EEE8D5' }}>
                <MessageSquare className="h-8 w-8" style={{ color: '#586E75' }} />
              </div>
              <h3 className="text-xl font-bold mb-4" style={{ color: '#586E75' }}>Direct Communication</h3>
              <p className="text-[#657B83]">Connect directly with employers and discuss opportunities seamlessly.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section className="py-20 bg-[#FDF6E3]" id="companies">
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-4xl font-bold mb-16 text-[#586E75]">Trusted by Leading Companies</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-12 items-center">
            <div className="bg-[#EEE8D5] p-6 rounded-lg shadow hover:shadow-lg transition-shadow">
              <img 
                src="/src/assets/company-logos/tata-logo.png" 
                alt="Tata" 
                className="h-12 w-auto mx-auto grayscale hover:grayscale-0 transition-all hover:scale-105 duration-300"
              />
            </div>
            <div className="bg-[#EEE8D5] p-6 rounded-lg shadow hover:shadow-lg transition-shadow">
              <img 
                src="/src/assets/company-logos/reliance-logo.png" 
                alt="Reliance" 
                className="h-12 w-auto mx-auto grayscale hover:grayscale-0 transition-all hover:scale-105 duration-300"
              />
            </div>
            <div className="bg-[#EEE8D5] p-6 rounded-lg shadow hover:shadow-lg transition-shadow">
              <img 
                src="/src/assets/company-logos/wipro-logo.png" 
                alt="Wipro" 
                className="h-12 w-auto mx-auto grayscale hover:grayscale-0 transition-all hover:scale-105 duration-300"
              />
            </div>
            <div className="bg-[#EEE8D5] p-6 rounded-lg shadow hover:shadow-lg transition-shadow">
              <img 
                src="/src/assets/company-logos/mahindra-logo.png" 
                alt="Mahindra" 
                className="h-12 w-auto mx-auto grayscale hover:grayscale-0 transition-all hover:scale-105 duration-300"
              />
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section id="cta" className="text-[#586E75] py-20" style={{ background: '#EEE8D5' }}>
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-4xl font-bold mb-8">Choose Your Path</h2>
          <p className="text-xl mb-12 max-w-2xl mx-auto text-[#657B83]">
            Join Pay-Day today and take the next step in your professional journey
          </p>
          
          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* Client Sign-up Card */}
            <div className="bg-[#FDF6E3] rounded-xl p-8 text-left" style={{ color: '#586E75' }}>
              <div className="flex items-center mb-4">
                <Building2 className="h-8 w-8 mr-3" />
                <h3 className="text-2xl font-bold">I'm a Client</h3>
              </div>
              <p className="text-[#657B83] mb-6">Looking to hire talented professionals? Post jobs and find the perfect match for your projects.</p>
              <ul className="space-y-3 mb-8 text-[#657B83]">
                <li className="flex items-center">
                  <CheckCircle2 className="h-5 w-5 mr-2" />
                  Post unlimited job listings
                </li>
                <li className="flex items-center">
                  <CheckCircle2 className="h-5 w-5 mr-2" />
                  Access global talent pool
                </li>
                <li className="flex items-center">
                  <CheckCircle2 className="h-5 w-5 mr-2" />
                  Secure payment system
                </li>
              </ul>
              <button 
                onClick={handleClientSignup}
                className="w-full py-3 px-6 rounded-full font-bold text-[#FDF6E3] transition-colors"
                style={{ background: '#AC9D57' }}
              >
                Sign Up as a Client
              </button>
            </div>

            {/* Worker Sign-up Card */}
            <div className="bg-[#FDF6E3] rounded-xl p-8 text-left" style={{ color: '#586E75' }}>
              <div className="flex items-center mb-4">
                <Briefcase className="h-8 w-8 mr-3" />
                <h3 className="text-2xl font-bold">I'm a Worker</h3>
              </div>
              <p className="text-[#657B83] mb-6">Ready to showcase your skills? Create your profile and start applying for opportunities.</p>
              <ul className="space-y-3 mb-8 text-[#657B83]">
                <li className="flex items-center">
                  <CheckCircle2 className="h-5 w-5 mr-2" />
                  Create professional profile
                </li>
                <li className="flex items-center">
                  <CheckCircle2 className="h-5 w-5 mr-2" />
                  Browse exclusive jobs
                </li>
                <li className="flex items-center">
                  <CheckCircle2 className="h-5 w-5 mr-2" />
                  Get paid securely
                </li>
              </ul>
              <button 
                onClick={handleWorkerSignup}
                className="w-full py-3 px-6 rounded-full font-bold text-[#FDF6E3] transition-colors"
                style={{ background: '#AC9D57' }}
              >
                Sign Up as a Worker
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#7D7B8D] text-[#FDF6E3] py-12">
        <div className="container mx-auto px-6">
          <div className="grid md:grid-cols-4 gap-12">
            <div>
              <div className="flex items-center space-x-2 text-2xl font-bold mb-6">
                <Wallet className="h-8 w-8" />
                <span>Pay-Day</span>
              </div>
              <p className="text-[#EEE8D5]">Connecting talent with opportunity worldwide.</p>
            </div>
            <div>
              <h3 className="font-bold mb-4">Company</h3>
              <ul className="space-y-2 text-[#EEE8D5]">
                <li><a href="/about" className="hover:text-[#FDF6E3]">About Us</a></li>
                <li><a href="/careers" className="hover:text-[#FDF6E3]">Careers</a></li>
                <li><a href="/press" className="hover:text-[#FDF6E3]">Press</a></li>
              </ul>
            </div>
            <div>
              <h3 className="font-bold mb-4">Resources</h3>
              <ul className="space-y-2 text-[#EEE8D5]">
                <li><a href="/blog" className="hover:text-[#FDF6E3]">Blog</a></li>
                <li><a href="/help" className="hover:text-[#FDF6E3]">Help Center</a></li>
                <li><a href="/guidelines" className="hover:text-[#FDF6E3]">Guidelines</a></li>
              </ul>
            </div>
            <div>
              <h3 className="font-bold mb-4">Legal</h3>
              <ul className="space-y-2 text-[#EEE8D5]">
                <li><a href="/privacy" className="hover:text-[#FDF6E3]">Privacy</a></li>
                <li><a href="/terms" className="hover:text-[#FDF6E3]">Terms</a></li>
                <li><a href="/security" className="hover:text-[#FDF6E3]">Security</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-[#EEE8D5] mt-12 pt-8 text-center text-[#EEE8D5]">
            <p>&copy; 2024 Pay-Day. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup-worker" element={<SignupWorker />} />
        <Route path="/signup-client" element={<SignupClient />} />
        <Route path="/client-dashboard" element={<ClientDashboard />} />
        <Route path="/worker-dashboard" element={<WorkerDashboard />} />
        <Route path="/test-dashboard" element={<TestDashboard />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </ToastProvider>
  );
}

export default App;