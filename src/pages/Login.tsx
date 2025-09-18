import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wallet, ArrowLeft } from 'lucide-react';
import { verifyPassword, isPasswordHashed, sanitizeInput } from '../utils/security';

const Login: React.FC = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      // Sanitize inputs
      const email = sanitizeInput(formData.email.trim().toLowerCase());
      const password = formData.password;
      
      // Check workers
      const workers = JSON.parse(localStorage.getItem('workers') || '[]');
      let authenticatedWorker = null;
      
      for (const worker of workers) {
        if (worker.email.toLowerCase() === email) {
          // Check if password is hashed or plain text
          if (isPasswordHashed(worker.password)) {
            // Use secure verification for hashed passwords
            const isValid = await verifyPassword(password, worker.password, worker.salt || '');
            if (isValid) {
              authenticatedWorker = worker;
              break;
            }
          } else {
            // Backward compatibility for plain text passwords
            if (worker.password === password) {
              authenticatedWorker = worker;
              break;
            }
          }
        }
      }
      
      // Check clients if no worker found
      let authenticatedClient = null;
      if (!authenticatedWorker) {
        const clients = JSON.parse(localStorage.getItem('clients') || '[]');
        
        for (const client of clients) {
          if (client.email.toLowerCase() === email) {
            // Check if password is hashed or plain text
            if (isPasswordHashed(client.password)) {
              // Use secure verification for hashed passwords
              const isValid = await verifyPassword(password, client.password, client.salt || '');
              if (isValid) {
                authenticatedClient = client;
                break;
              }
            } else {
              // Backward compatibility for plain text passwords
              if (client.password === password) {
                authenticatedClient = client;
                break;
              }
            }
          }
        }
      }
      
      if (authenticatedWorker) {
        // Create secure session with timeout
        const sessionData = {
          ...authenticatedWorker,
          type: 'worker',
          sessionStart: Date.now(),
          sessionToken: Math.random().toString(36).substring(2)
        };
        localStorage.setItem('currentUser', JSON.stringify(sessionData));
        navigate('/worker-dashboard');
      } else if (authenticatedClient) {
        // Create secure session with timeout
        const sessionData = {
          ...authenticatedClient,
          type: 'client',
          sessionStart: Date.now(),
          sessionToken: Math.random().toString(36).substring(2)
        };
        localStorage.setItem('currentUser', JSON.stringify(sessionData));
        navigate('/client-dashboard');
      } else {
        alert('Invalid email or password');
      }
    } catch (error) {
      console.error('Login error:', error);
      alert('Login failed. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-[#FDF6E3]">
      <header className="bg-[#EEE8D5] shadow-sm">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center space-x-2">
              <Wallet className="h-8 w-8" style={{ color: '#586E75' }} />
              <span className="text-2xl font-bold" style={{ color: '#586E75' }}>Pay-Day</span>
            </Link>
            <Link to="/" className="flex items-center text-[#586E75] hover:text-[#B58900]">
              <ArrowLeft className="h-5 w-5 mr-2" />
              Back to Home
            </Link>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        <div className="max-w-md mx-auto">
          <div className="bg-[#FDF6E3] rounded-lg shadow-md p-8">
            <h1 className="text-3xl font-bold mb-6" style={{ color: '#586E75' }}>Welcome Back</h1>
            <p className="text-[#657B83] mb-8">Sign in to access your account</p>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-[#586E75] mb-1">Email Address</label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-[#586E75] mb-1">Password</label>
                <input
                  type="password"
                  id="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="remember"
                    className="h-4 w-4 text-[#B58900] focus:ring-[#B58900] border-[#EEE8D5] rounded"
                  />
                  <label htmlFor="remember" className="ml-2 block text-sm text-[#586E75]">
                    Remember me
                  </label>
                </div>
                <a href="#" className="text-sm text-[#B58900] hover:text-[#AC9D57]">
                  Forgot password?
                </a>
              </div>

              <button
                type="submit"
                className="w-full py-3 px-6 bg-[#AC9D57] text-[#FDF6E3] rounded-full font-bold hover:bg-[#B58900] transition-colors"
              >
                Sign In
              </button>
            </form>

            <div className="mt-8 text-center">
              <p className="text-[#657B83]">Don't have an account?</p>
              <div className="mt-4 space-x-4">
                <Link
                  to="/signup-client"
                  className="text-[#B58900] hover:text-[#AC9D57] font-medium"
                >
                  Sign up as a Client
                </Link>
                <span className="text-[#657B83]">|</span>
                <Link
                  to="/signup-worker"
                  className="text-[#B58900] hover:text-[#AC9D57] font-medium"
                >
                  Sign up as a Worker
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Login;
