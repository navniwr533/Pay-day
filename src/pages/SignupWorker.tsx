import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wallet, ArrowLeft } from 'lucide-react';
import { DAILY_WAGE_CATEGORIES, WORK_TYPES } from '../utils/constants';
import { validatePhoneNumber } from '../utils/notifications';
import { hashPassword, validatePasswordStrength, sanitizeInput } from '../utils/security';

const SignupWorker: React.FC = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phoneNumber: '',
    broadFunctionArea: '',
    typeOfRoles: '',
    skills: '',
    age: '',
    notifications: true,
    agreement: false
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const checked = type === 'checkbox' ? (e.target as HTMLInputElement).checked : undefined;
    
    // Special handling for email field
    if (name === 'email') {
      // If user hasn't typed @ yet, append @gmail.com
      if (!value.includes('@')) {
        setFormData(prev => ({
          ...prev,
          [name]: value + '@gmail.com'
        }));
        return;
      }
    }
    
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      // Sanitize inputs
      const firstName = sanitizeInput(formData.firstName.trim());
      const lastName = sanitizeInput(formData.lastName.trim());
      const email = formData.email.trim().toLowerCase();
      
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
      
      // Get existing workers or initialize empty array
      const existingWorkers = JSON.parse(localStorage.getItem('workers') || '[]');
      
      // Check if email already exists
      if (existingWorkers.some((worker: any) => worker.email.toLowerCase() === email)) {
        alert('An account with this email already exists');
        return;
      }
      
      // Hash the password securely
      const { hash, salt } = await hashPassword(formData.password);
      
      // Add new worker with secure password storage
      const newWorker = {
        ...formData,
        firstName,
        lastName,
        email,
        password: hash,
        salt: salt,
        id: Date.now().toString(),
        type: 'worker',
        createdAt: new Date().toISOString()
      };
      
      existingWorkers.push(newWorker);
      localStorage.setItem('workers', JSON.stringify(existingWorkers));
      
      // Store current user with session info
      const sessionData = {
        ...newWorker,
        sessionStart: Date.now(),
        sessionToken: Math.random().toString(36).substring(2)
      };
      localStorage.setItem('currentUser', JSON.stringify(sessionData));
      
      // Navigate to worker dashboard
      navigate('/worker-dashboard');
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
            <h1 className="text-3xl font-bold mb-6" style={{ color: '#586E75' }}>Create Your Worker Account</h1>
            <p className="text-[#657B83] mb-8">Join our community of professionals and start finding great opportunities.</p>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="firstName" className="block text-sm font-medium text-[#586E75] mb-1">First Name</label>
                  <input
                    type="text"
                    id="firstName"
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="lastName" className="block text-sm font-medium text-[#586E75] mb-1">Last Name</label>
                  <input
                    type="text"
                    id="lastName"
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-[#586E75] mb-1">Email Address</label>
                <div className="relative">
                  <input
                    type="text"
                    id="email"
                    name="email"
                    value={formData.email.split('@')[0]}
                    onChange={(e) => {
                      const username = e.target.value;
                      setFormData(prev => ({
                        ...prev,
                        email: username + '@gmail.com'
                      }));
                    }}
                    className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75] pr-24"
                    placeholder="Enter your email"
                    required
                  />
                  <span 
                    className="absolute right-3 top-2 font-bold"
                    style={{ color: '#586E75' }}
                  >
                    @gmail.com
                  </span>
                </div>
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
                <label htmlFor="broadFunctionArea" className="block text-sm font-medium text-[#586E75] mb-1">Type of Work</label>
                <select
                  id="broadFunctionArea"
                  name="broadFunctionArea"
                  value={formData.broadFunctionArea}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                >
                  <option value="">Select Work Type</option>
                  {DAILY_WAGE_CATEGORIES.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="typeOfRoles" className="block text-sm font-medium text-[#586E75] mb-1">Specific Roles</label>
                <select
                  id="typeOfRoles"
                  name="typeOfRoles"
                  value={formData.typeOfRoles}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                >
                  <option value="">Select Role</option>
                  {WORK_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="skills" className="block text-sm font-medium text-[#586E75] mb-1">Skills (comma separated)</label>
                <textarea
                  id="skills"
                  name="skills"
                  value={formData.skills}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  placeholder="e.g., JavaScript, React, Node.js"
                  required
                />
              </div>

              <div>
                <label htmlFor="age" className="block text-sm font-medium text-[#586E75] mb-1">Age</label>
                <input
                  type="number"
                  id="age"
                  name="age"
                  value={formData.age}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  min="18"
                  max="100"
                  required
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
                    Receive email notifications about new job opportunities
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

export default SignupWorker;
