import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wallet, ArrowLeft } from 'lucide-react';
import { validateEmail, validatePhoneNumber } from '../utils/notifications';
import { hashPassword, validatePasswordStrength, sanitizeInput } from '../utils/security';

const SignupClient: React.FC = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    companyName: '',
    email: '',
    password: '',
    phoneNumber: '',
    industry: '',
    companySize: '',
    website: '',
    notifications: false,
    agreement: false
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = type === 'checkbox' ? (e.target as HTMLInputElement).checked : undefined;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      // Sanitize and validate inputs
      const email = sanitizeInput(formData.email.trim().toLowerCase());
      const companyName = sanitizeInput(formData.companyName.trim());
      
      // Validate email
      if (!validateEmail(email)) {
        alert('Please enter a valid email address');
        return;
      }
      
      // Validate password strength
      const passwordValidation = validatePasswordStrength(formData.password);
      if (!passwordValidation.isValid) {
        alert('Password requirements:\n' + passwordValidation.errors.join('\n'));
        return;
      }
      
      // Validate phone number
      if (!validatePhoneNumber(formData.phoneNumber)) {
        alert('Please enter a valid phone number');
        return;
      }
      
      // Get existing clients or initialize empty array
      const existingClients = JSON.parse(localStorage.getItem('clients') || '[]');
      
      // Check if email already exists
      if (existingClients.some((client: any) => client.email.toLowerCase() === email)) {
        alert('An account with this email already exists');
        return;
      }
      
      // Hash the password securely
      const { hash, salt } = await hashPassword(formData.password);
      
      // Add new client with secure password storage
      const newClient = {
        ...formData,
        companyName,
        email,
        password: hash,
        salt: salt,
        id: Date.now().toString(),
        type: 'client',
        createdAt: new Date().toISOString()
      };
      
      existingClients.push(newClient);
      localStorage.setItem('clients', JSON.stringify(existingClients));
      
      // Store current user with session info
      const sessionData = {
        ...newClient,
        isFirstLogin: true,
        sessionStart: Date.now(),
        sessionToken: Math.random().toString(36).substring(2)
      };
      localStorage.setItem('currentUser', JSON.stringify(sessionData));
      
      // Navigate to client dashboard
      navigate('/client-dashboard');
    } catch (error) {
      console.error('Signup error:', error);
      alert('Signup failed. Please try again.');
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
            <div className="flex items-center space-x-4">
              <Link to="/login" className="text-[#586E75] hover:text-[#B58900]">
                Already have an account? Login
              </Link>
              <Link to="/" className="flex items-center text-[#586E75] hover:text-[#B58900]">
                <ArrowLeft className="h-5 w-5 mr-2" />
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        <div className="max-w-2xl mx-auto">
          <div className="bg-[#FDF6E3] rounded-lg shadow-md p-8">
            <h1 className="text-3xl font-bold mb-6" style={{ color: '#586E75' }}>Create Your Client Account</h1>
            <p className="text-[#657B83] mb-8">Start hiring talented professionals for your projects.</p>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="companyName" className="block text-sm font-medium text-[#586E75] mb-1">Company Name</label>
                <input
                  type="text"
                  id="companyName"
                  name="companyName"
                  value={formData.companyName}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                />
              </div>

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
                  minLength={6}
                />
              </div>

              <div>
                <label htmlFor="phoneNumber" className="block text-sm font-medium text-[#586E75] mb-1">Phone Number</label>
                <input
                  type="tel"
                  id="phoneNumber"
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                />
              </div>

              <div>
                <label htmlFor="industry" className="block text-sm font-medium text-[#586E75] mb-1">Industry</label>
                <select
                  id="industry"
                  name="industry"
                  value={formData.industry}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                >
                  <option value="">Select Industry</option>
                  <option value="technology">Technology</option>
                  <option value="finance">Finance</option>
                  <option value="healthcare">Healthcare</option>
                  <option value="education">Education</option>
                  <option value="retail">Retail</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label htmlFor="companySize" className="block text-sm font-medium text-[#586E75] mb-1">Company Size</label>
                <select
                  id="companySize"
                  name="companySize"
                  value={formData.companySize}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                >
                  <option value="">Select Company Size</option>
                  <option value="1-10">1-10 employees</option>
                  <option value="11-50">11-50 employees</option>
                  <option value="51-200">51-200 employees</option>
                  <option value="201-500">201-500 employees</option>
                  <option value="501+">501+ employees</option>
                </select>
              </div>

              <div>
                <label htmlFor="website" className="block text-sm font-medium text-[#586E75] mb-1">Company Website</label>
                <input
                  type="url"
                  id="website"
                  name="website"
                  value={formData.website}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  placeholder="https://"
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="notifications"
                    name="notifications"
                    checked={formData.notifications}
                    onChange={handleChange}
                    className="h-4 w-4 text-[#B58900] focus:ring-[#B58900] border-[#EEE8D5] rounded"
                  />
                  <label htmlFor="notifications" className="ml-2 block text-sm text-[#586E75]">
                    Receive email notifications about new applicants
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="agreement"
                    name="agreement"
                    checked={formData.agreement}
                    onChange={handleChange}
                    className="h-4 w-4 text-[#B58900] focus:ring-[#B58900] border-[#EEE8D5] rounded"
                    required
                  />
                  <label htmlFor="agreement" className="ml-2 block text-sm text-[#586E75]">
                    I agree to the Terms of Service and Privacy Policy
                  </label>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 px-6 bg-[#AC9D57] text-[#FDF6E3] rounded-full font-bold hover:bg-[#B58900] transition-colors"
              >
                Create Account
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};

export default SignupClient;