import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Briefcase, 
  MapPin, 
  Phone, 
  Mail,
  User,
  Settings,
  Bell,
  Menu,
  X,
  Building2,
  MessageSquare,
  LogOut,
  Lock,
  DollarSign,
  BookOpen,
  Star,
  ChevronRight,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  Calendar,
  Wallet
} from 'lucide-react';
import { makePhoneCall, sendGmailEmail, sendHireNotification } from '../utils/notifications';

interface WorkerProfile {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phoneNumber: string;
  broadFunctionArea: string;
  typeOfRoles: string;
  skills: string;
  age: string;
  address?: string;
}

export default function ClientDashboard() {
  const navigate = useNavigate();
  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [filteredWorkers, setFilteredWorkers] = useState<WorkerProfile[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    minAge: '',
    maxAge: '',
    skills: ''
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('jobs');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showUpdateProfile, setShowUpdateProfile] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileUpdates, setProfileUpdates] = useState({
    firstName: '',
    lastName: '',
    phoneNumber: '',
    companyName: ''
  });
  const [notifications, setNotifications] = useState<Array<{
    id: string;
    type: string;
    title: string;
    message: string;
    time: string;
  }>>([
    { id: '1', type: 'message', title: 'New Message', message: 'Message from potential candidate', time: '2 hours ago' },
    { id: '2', type: 'application', title: 'New Application', message: 'New job application received', time: '1 day ago' }
  ]);
  const [showWageModal, setShowWageModal] = useState(false);
  const [selectedWorker, setSelectedWorker] = useState<WorkerProfile | null>(null);
  const [wage, setWage] = useState('500');
  const [actionType, setActionType] = useState<'hire' | 'email'>('hire');
  const [wagePeriod, setWagePeriod] = useState<'day' | 'week' | 'month'>('day');
  const [currency, setCurrency] = useState<'INR' | 'USD'>('INR');

  useEffect(() => {
    const user = localStorage.getItem('currentUser');
    if (!user) {
      navigate('/login');
      return;
    }
    setCurrentUser(JSON.parse(user));

    // Load workers from localStorage
    const storedWorkers = JSON.parse(localStorage.getItem('workers') || '[]');
    if (storedWorkers.length > 0) {
      setWorkers(storedWorkers);
      setFilteredWorkers(storedWorkers);
    }
  }, [navigate]);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value.toLowerCase();
    setSearchTerm(term);
    filterWorkers(term, filters);
  };

  const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const newFilters = { ...filters, [name]: value };
    setFilters(newFilters);
    filterWorkers(searchTerm, newFilters);
  };

  const filterWorkers = (term: string, currentFilters: typeof filters) => {
    let filtered = workers.filter(worker => {
      const matchesSearch = 
        worker.firstName.toLowerCase().includes(term) ||
        worker.lastName.toLowerCase().includes(term) ||
        worker.skills.toLowerCase().includes(term) ||
        worker.broadFunctionArea.toLowerCase().includes(term);

      const matchesAge = 
        (!currentFilters.minAge || parseInt(worker.age) >= parseInt(currentFilters.minAge)) &&
        (!currentFilters.maxAge || parseInt(worker.age) <= parseInt(currentFilters.maxAge));

      const matchesSkills = 
        !currentFilters.skills || 
        worker.skills.toLowerCase().includes(currentFilters.skills.toLowerCase());

      return matchesSearch && matchesAge && matchesSkills;
    });

    setFilteredWorkers(filtered);
  };

  const getWageRange = () => {
    switch (wagePeriod) {
      case 'day':
        return { min: 100, max: 5000 };
      case 'week':
        return { min: 500, max: 35000 };
      case 'month':
        return { min: 3000, max: 150000 };
      default:
        return { min: 100, max: 5000 };
    }
  };

  const convertToUSD = (amount: number) => {
    // Using approximate conversion rate (you might want to use a real-time API)
    return Math.round(amount * 0.012);
  };

  const formatWage = (amount: string) => {
    const numAmount = parseInt(amount);
    if (currency === 'USD') {
      return `$${convertToUSD(numAmount)}`;
    }
    return `₹${amount}`;
  };

  const handleWageSubmit = async () => {
    if (!selectedWorker) return;

    const wageAmount = formatWage(wage);
    const periodText = wagePeriod === 'day' ? 'per day' : wagePeriod === 'week' ? 'per week' : 'per month';

    if (actionType === 'hire') {
      const notification = await sendHireNotification(
        `${selectedWorker.firstName} ${selectedWorker.lastName}`,
        selectedWorker.phoneNumber,
        selectedWorker.email,
        currentUser.companyName,
        currentUser.phoneNumber,
        `${wageAmount} ${periodText}`
      );

      if (notification.success) {
        alert('Hire notification sent successfully!');
      } else {
        alert('Failed to send hire notification. Please try again.');
      }
    } else if (actionType === 'email') {
      const subject = 'Job Opportunity from ' + currentUser.companyName;
      const body = `Hello ${selectedWorker.firstName},

I would like to offer you a job opportunity with a wage of ${wageAmount} ${periodText}.

Company Details:
- Company Name: ${currentUser.companyName}
- Contact Number: ${currentUser.phoneNumber}

Please feel free to reach out to discuss this opportunity further.

Best regards,
${currentUser.companyName}`;

      sendGmailEmail(selectedWorker.email!, subject, body);
    }

    setShowWageModal(false);
    setSelectedWorker(null);
    setWage('500');
    setWagePeriod('day');
  };

  const handleHire = (worker: WorkerProfile) => {
    setSelectedWorker(worker);
    setActionType('hire');
    setShowWageModal(true);
  };

  const handleEmail = (worker: WorkerProfile) => {
    setSelectedWorker(worker);
    setActionType('email');
    setShowWageModal(true);
  };

  const handleCall = (phoneNumber: string) => {
    makePhoneCall(phoneNumber);
  };

  const handleUpdateProfile = () => {
    const updatedUser = {
      ...currentUser,
      ...profileUpdates
    };
    localStorage.setItem('currentUser', JSON.stringify(updatedUser));
    setCurrentUser(updatedUser);
    setShowUpdateProfile(false);
    alert('Profile updated successfully!');
  };

  const handleChangePassword = () => {
    if (newPassword !== confirmPassword) {
      alert('New passwords do not match!');
      return;
    }
    const updatedUser = {
      ...currentUser,
      password: newPassword
    };
    localStorage.setItem('currentUser', JSON.stringify(updatedUser));
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowChangePassword(false);
    alert('Password changed successfully!');
  };

  const handleNotificationClick = (notification: { id: string; type: string; title: string; message: string; time: string; }) => {
    setShowNotifications(false);
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Briefcase },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  const sidebarItems = [
    { id: 'payments', label: 'Payments', icon: DollarSign },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'reviews', label: 'Company Reviews', icon: Star }
  ];

  return (
    <div className="min-h-screen bg-[#FDF6E3]">
      {/* Sidebar */}
      <div className={`fixed inset-y-0 left-0 w-64 bg-[#EEE8D5] shadow-lg transform ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} transition-transform duration-300 ease-in-out z-50`}>
        <div className="p-4">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center space-x-2 text-2xl font-bold text-[#586E75]">
              <Wallet className="h-8 w-8" />
              <span>Pay-Day</span>
            </div>
            <button onClick={() => setIsSidebarOpen(false)} className="p-1 rounded-full hover:bg-[#FDF6E3]">
              <X className="h-6 w-6" style={{ color: '#586E75' }} />
            </button>
          </div>
          <nav className="space-y-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                  activeTab === item.id 
                    ? 'bg-[#B58900] text-[#FDF6E3]' 
                    : 'text-[#586E75] hover:bg-[#FDF6E3]'
                }`}
              >
                <item.icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
          <div className="mt-8">
            <h3 className="text-sm font-medium text-[#586E75] mb-4">Quick Access</h3>
            <div className="space-y-2">
              {sidebarItems.map((item) => (
                <button
                  key={item.id}
                  className="w-full flex items-center justify-between px-4 py-2 text-[#586E75] hover:bg-[#FDF6E3] rounded-lg transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <item.icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </div>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className={`transition-all duration-300 ${isSidebarOpen ? 'ml-64' : 'ml-0'}`}>
        {/* Header */}
        <header className="bg-[#EEE8D5] shadow-sm">
          <div className="container mx-auto px-6 py-4">
            <div className="flex items-center justify-between">
              <button 
                onClick={() => setIsSidebarOpen(true)}
                className="p-2 rounded-full hover:bg-[#FDF6E3]"
              >
                <Menu className="h-6 w-6" style={{ color: '#586E75' }} />
              </button>
              <div className="flex items-center space-x-4">
                <button 
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="relative p-2 rounded-full hover:bg-[#FDF6E3]"
                >
                  <Bell className="h-6 w-6" style={{ color: '#586E75' }} />
                  {notifications.length > 0 && (
                    <span className="absolute top-0 right-0 w-4 h-4 bg-[#DC322F] text-[#FDF6E3] text-xs rounded-full flex items-center justify-center">
                      {notifications.length}
                    </span>
                  )}
                </button>
                <div className="relative">
                  <button 
                    onClick={() => setShowProfileMenu(!showProfileMenu)}
                    className="flex items-center space-x-2 p-2 rounded-full hover:bg-[#FDF6E3]"
                  >
                    <User className="h-6 w-6" style={{ color: '#586E75' }} />
                    <span className="text-[#586E75]">{currentUser?.firstName}</span>
                  </button>
                  {showProfileMenu && (
                    <div className="absolute right-0 mt-2 w-48 bg-[#FDF6E3] rounded-lg shadow-lg py-2 z-50">
                      <button
                        onClick={() => setShowUpdateProfile(true)}
                        className="block w-full text-left px-4 py-2 text-[#586E75] hover:bg-[#EEE8D5] transition-colors"
                      >
                        Update Profile
                      </button>
                      <button
                        onClick={() => setShowChangePassword(true)}
                        className="block w-full text-left px-4 py-2 text-[#586E75] hover:bg-[#EEE8D5] transition-colors"
                      >
                        Change Password
                      </button>
                      <button
                        onClick={() => {
                          localStorage.removeItem('currentUser');
                          navigate('/login');
                        }}
                        className="block w-full text-left px-4 py-2 text-[#DC322F] hover:bg-[#EEE8D5] transition-colors"
                      >
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Rest of the existing content */}
        <div className="container mx-auto px-6 py-8">
          <div className="bg-[#FDF6E3] rounded-lg shadow-md p-6 mb-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <input
                  type="text"
                  placeholder="Search by name, skills, or function area..."
                  className="w-full p-2 border border-[#EEE8D5] rounded focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] transition-colors bg-[#FDF6E3] text-[#586E75]"
                  value={searchTerm}
                  onChange={handleSearch}
                />
              </div>
              <div className="flex gap-4">
                <input
                  type="number"
                  placeholder="Min Age"
                  name="minAge"
                  className="w-24 p-2 border border-[#EEE8D5] rounded focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] transition-colors bg-[#FDF6E3] text-[#586E75]"
                  value={filters.minAge}
                  onChange={handleFilterChange}
                />
                <input
                  type="number"
                  placeholder="Max Age"
                  name="maxAge"
                  className="w-24 p-2 border border-[#EEE8D5] rounded focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] transition-colors bg-[#FDF6E3] text-[#586E75]"
                  value={filters.maxAge}
                  onChange={handleFilterChange}
                />
                <input
                  type="text"
                  placeholder="Skills"
                  name="skills"
                  className="w-32 p-2 border border-[#EEE8D5] rounded focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] transition-colors bg-[#FDF6E3] text-[#586E75]"
                  value={filters.skills}
                  onChange={handleFilterChange}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredWorkers.map((worker) => (
              <div key={worker.id} className="bg-[#FDF6E3] rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow border border-[#EEE8D5]">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h2 className="text-xl font-semibold text-[#586E75]">
                      {worker.firstName} {worker.lastName}
                    </h2>
                    <div className="flex items-center text-[#586E75] mt-1">
                      <Briefcase className="h-4 w-4 mr-2 text-[#586E75]" />
                      <span>{worker.broadFunctionArea}</span>
                    </div>
                    {worker.address && (
                      <div className="flex items-center text-[#586E75] mt-1">
                        <MapPin className="h-4 w-4 mr-2 text-[#586E75]" />
                        <span>{worker.address}</span>
                      </div>
                    )}
                  </div>
                  <span className="bg-[#EEE8D5] text-[#586E75] px-3 py-1 rounded-full text-sm font-medium border border-[#EEE8D5]">
                    Age: {worker.age}
                  </span>
                </div>

                <div className="mb-4">
                  <h3 className="font-medium text-[#586E75] mb-2">Skills:</h3>
                  <p className="text-[#586E75]">{worker.skills}</p>
                </div>

                <div className="border-t border-[#EEE8D5] pt-4">
                  <div className="flex justify-between items-center">
                    <div className="flex gap-2">
                      {worker.phoneNumber && (
                        <button
                          onClick={() => handleCall(worker.phoneNumber)}
                          className="p-2 text-[#586E75] hover:bg-[#EEE8D5] rounded-full transition-colors"
                          title="Call"
                        >
                          <Phone className="h-5 w-5" />
                        </button>
                      )}
                      {worker.email && (
                        <button
                          onClick={() => handleEmail(worker)}
                          className="p-2 text-[#586E75] hover:bg-[#EEE8D5] rounded-full transition-colors"
                          title="Email"
                        >
                          <Mail className="h-5 w-5" />
                        </button>
                      )}
                    </div>
                    <button
                      onClick={() => handleHire(worker)}
                      className="bg-[#AC9D57] text-[#FDF6E3] px-6 py-2 rounded-lg hover:bg-[#B58900] transition-colors font-medium"
                    >
                      Hire
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Notifications Panel */}
      {showNotifications && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-end z-50">
          <div className="w-96 bg-[#FDF6E3] h-full shadow-xl transform transition-transform duration-300 ease-in-out">
            <div className="p-4 border-b border-[#EEE8D5]">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold" style={{ color: '#586E75' }}>Notifications</h2>
                <button 
                  onClick={() => setShowNotifications(false)}
                  className="p-1 rounded-full hover:bg-[#EEE8D5]"
                >
                  <X className="h-6 w-6" style={{ color: '#586E75' }} />
                </button>
              </div>
            </div>
            <div className="p-4 space-y-4">
              {notifications.map((notification) => (
                <div 
                  key={notification.id}
                  className="p-4 bg-[#EEE8D5] rounded-lg cursor-pointer hover:bg-[#FDF6E3] transition-colors"
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="flex items-start space-x-3">
                    <div className="p-2 rounded-full bg-[#FDF6E3]">
                      {notification.type === 'message' ? (
                        <MessageSquare className="h-5 w-5" style={{ color: '#B58900' }} />
                      ) : (
                        <Briefcase className="h-5 w-5" style={{ color: '#B58900' }} />
                      )}
                    </div>
                    <div>
                      <h3 className="font-medium text-[#586E75]">{notification.title}</h3>
                      <p className="text-sm text-[#657B83]">{notification.message}</p>
                      <p className="text-xs text-[#657B83] mt-1">{notification.time}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Update Profile Modal */}
      {showUpdateProfile && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-[#FDF6E3] p-6 rounded-lg shadow-xl w-full max-w-md">
            <h2 className="text-2xl font-bold mb-6" style={{ color: '#586E75' }}>Update Profile</h2>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#586E75] mb-1">First Name</label>
                <input
                  type="text"
                  value={profileUpdates.firstName}
                  onChange={(e) => setProfileUpdates({...profileUpdates, firstName: e.target.value})}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#586E75] mb-1">Last Name</label>
                <input
                  type="text"
                  value={profileUpdates.lastName}
                  onChange={(e) => setProfileUpdates({...profileUpdates, lastName: e.target.value})}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#586E75] mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={profileUpdates.phoneNumber}
                  onChange={(e) => setProfileUpdates({...profileUpdates, phoneNumber: e.target.value})}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#586E75] mb-1">Company Name</label>
                <input
                  type="text"
                  value={profileUpdates.companyName}
                  onChange={(e) => setProfileUpdates({...profileUpdates, companyName: e.target.value})}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                />
              </div>
              <div className="flex justify-end space-x-4">
                <button
                  type="button"
                  onClick={() => setShowUpdateProfile(false)}
                  className="px-4 py-2 text-[#586E75] hover:bg-[#EEE8D5] rounded-full transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#AC9D57] text-[#FDF6E3] rounded-full font-bold hover:bg-[#B58900] transition-colors"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {showChangePassword && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-[#FDF6E3] p-6 rounded-lg shadow-xl w-full max-w-md">
            <h2 className="text-2xl font-bold mb-6" style={{ color: '#586E75' }}>Change Password</h2>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#586E75] mb-1">Current Password</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#586E75] mb-1">New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#586E75] mb-1">Confirm New Password</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                  required
                />
              </div>
              <div className="flex justify-end space-x-4">
                <button
                  type="button"
                  onClick={() => setShowChangePassword(false)}
                  className="px-4 py-2 text-[#586E75] hover:bg-[#EEE8D5] rounded-full transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#AC9D57] text-[#FDF6E3] rounded-full font-bold hover:bg-[#B58900] transition-colors"
                >
                  Change Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Wage Modal */}
      {showWageModal && selectedWorker && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-[#FDF6E3] p-6 rounded-lg shadow-xl w-full max-w-md">
            <h2 className="text-2xl font-bold mb-6" style={{ color: '#586E75' }}>
              {actionType === 'hire' ? 'Hire Worker' : 'Send Email'}
            </h2>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div className="flex space-x-4">
                  <button
                    onClick={() => setWagePeriod('day')}
                    className={`px-4 py-2 rounded-lg ${
                      wagePeriod === 'day'
                        ? 'bg-[#AC9D57] text-[#FDF6E3]'
                        : 'bg-[#EEE8D5] text-[#586E75]'
                    }`}
                  >
                    Per Day
                  </button>
                  <button
                    onClick={() => setWagePeriod('week')}
                    className={`px-4 py-2 rounded-lg ${
                      wagePeriod === 'week'
                        ? 'bg-[#AC9D57] text-[#FDF6E3]'
                        : 'bg-[#EEE8D5] text-[#586E75]'
                    }`}
                  >
                    Per Week
                  </button>
                  <button
                    onClick={() => setWagePeriod('month')}
                    className={`px-4 py-2 rounded-lg ${
                      wagePeriod === 'month'
                        ? 'bg-[#AC9D57] text-[#FDF6E3]'
                        : 'bg-[#EEE8D5] text-[#586E75]'
                    }`}
                  >
                    Per Month
                  </button>
                </div>
                <button
                  onClick={() => setCurrency(currency === 'INR' ? 'USD' : 'INR')}
                  className="px-4 py-2 bg-[#EEE8D5] text-[#586E75] rounded-lg hover:bg-[#AC9D57] hover:text-[#FDF6E3] transition-colors"
                >
                  {currency}
                </button>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#586E75] mb-2">
                  Wage ({currency})
                </label>
                <input
                  type="range"
                  min={getWageRange().min}
                  max={getWageRange().max}
                  step={wagePeriod === 'day' ? 100 : wagePeriod === 'week' ? 500 : 1000}
                  value={wage}
                  onChange={(e) => setWage(e.target.value)}
                  className="w-full h-2 bg-[#EEE8D5] rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-sm text-[#586E75] mt-1">
                  <span>{formatWage(getWageRange().min.toString())}</span>
                  <span className="font-bold">{formatWage(wage)}</span>
                  <span>{formatWage(getWageRange().max.toString())}</span>
                </div>
              </div>
              <div className="flex justify-end space-x-4">
                <button
                  onClick={() => {
                    setShowWageModal(false);
                    setSelectedWorker(null);
                  }}
                  className="px-4 py-2 text-[#586E75] hover:bg-[#EEE8D5] rounded-full transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleWageSubmit}
                  className="px-4 py-2 bg-[#AC9D57] text-[#FDF6E3] rounded-full font-bold hover:bg-[#B58900] transition-colors"
                >
                  {actionType === 'hire' ? 'Send Hire Request' : 'Send Email'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
