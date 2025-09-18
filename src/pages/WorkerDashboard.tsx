import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Briefcase, 
  User, 
  Settings, 
  Bell, 
  BookOpen, 
  Star, 
  Menu, 
  X,
  DollarSign,
  LogOut,
  CreditCard,
  HelpCircle,
  Trash2,
  PowerOff,
  Lock,
  Shield,
  MessageSquare,
  ChevronRight,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { 
    calculateWorkerScore,
    updateWorkerHistory,
    getAdjustedPayRate,
    shouldDeactivateWorker,
    shouldNotifyWorker,
    generateWorkerNotification
} from '../utils/jobDistribution';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const WorkerDashboard: React.FC = () => {
    const navigate = useNavigate();
    const [currentUser, setCurrentUser] = useState<any>(null);
    const [activeTab, setActiveTab] = useState('profile');
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [profileVisibility, setProfileVisibility] = useState('public');
    const [language, setLanguage] = useState('english');
    const [timeZone, setTimeZone] = useState('Asia/Kolkata');
    const [paymentMethod, setPaymentMethod] = useState('bank');
    const [paymentFrequency, setPaymentFrequency] = useState('weekly');
    const [payoutNotifications, setPayoutNotifications] = useState(true);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [is2FAEnabled, setIs2FAEnabled] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const [showUpdateProfile, setShowUpdateProfile] = useState(false);
    const [showChangePassword, setShowChangePassword] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [profileUpdates, setProfileUpdates] = useState({
        firstName: currentUser?.firstName || '',
        lastName: currentUser?.lastName || '',
        phoneNumber: currentUser?.phoneNumber || '',
        age: currentUser?.age || ''
    });
    const [earningsData, setEarningsData] = useState({
        totalEarnings: 12500,
        thisMonth: 3200,
        lastMonth: 2800,
        weeklyAverage: 800,
        dailyAverage: 114,
        transactions: [
            { id: 1, amount: 1200, date: '2024-03-15', status: 'completed', type: 'job' },
            { id: 2, amount: 800, date: '2024-03-10', status: 'completed', type: 'job' },
            { id: 3, amount: 1500, date: '2024-03-05', status: 'completed', type: 'job' },
            { id: 4, amount: 600, date: '2024-03-01', status: 'completed', type: 'job' }
        ],
        chartData: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
            datasets: [
                {
                    label: 'Earnings',
                    data: [2000, 2500, 3200, 2800, 3500, 4000],
                    borderColor: '#B58900',
                    backgroundColor: 'rgba(181, 137, 0, 0.1)',
                    tension: 0.4,
                    fill: true
                }
            ]
        }
    });
    const [selectedTimeframe, setSelectedTimeframe] = useState('month');
    const [isHovered, setIsHovered] = useState(false);
    const [workerStats, setWorkerStats] = useState({
        workDaysThisWeek: 0,
        recentWorkHistory: [0, 0, 0, 0], // Last 4 weeks
        basePayRate: 15, // Default base pay rate
        rating: 4.5, // Default rating
        isActive: true
    });
    const [statusNotifications, setStatusNotifications] = useState<string[]>([]);
    const [notifications, setNotifications] = useState<Array<{
        id: string;
        type: string;
        title: string;
        message: string;
        time: string;
    }>>([
        { id: '1', type: 'job', title: 'New Job Offer', message: 'You have received a new job offer from ABC Company', time: '2 hours ago' },
        { id: '2', type: 'message', title: 'New Message', message: 'Message from XYZ Hiring Manager', time: '1 day ago' }
    ]);

    const visibilityOptions = [
        { value: 'public', label: 'Public (Any hirer can view)' },
        { value: 'verified', label: 'Only verified hirers can view' },
        { value: 'specified', label: 'Only specified hirers can view' }
    ];

    const languageOptions = [
        { value: 'english', label: 'English' },
        { value: 'hindi', label: 'हिंदी (Hindi)' },
        { value: 'tamil', label: 'தமிழ் (Tamil)' },
        { value: 'telugu', label: 'తెలుగు (Telugu)' }
    ];

    const timeZoneOptions = [
        { value: 'Asia/Kolkata', label: 'Indian Standard Time (IST)' },
        { value: 'Asia/Dubai', label: 'Gulf Standard Time (GST)' },
        { value: 'Asia/Singapore', label: 'Singapore Time (SGT)' },
        { value: 'Asia/Tokyo', label: 'Japan Standard Time (JST)' }
    ];

    const paymentMethods = [
        { value: 'bank', label: 'Bank Account' },
        { value: 'paypal', label: 'PayPal' },
        { value: 'upi', label: 'UPI' }
    ];

    const frequencyOptions = [
        { value: 'weekly', label: 'Weekly' },
        { value: 'biweekly', label: 'Bi-weekly' },
        { value: 'monthly', label: 'Monthly' }
    ];

    useEffect(() => {
        const user = localStorage.getItem('currentUser');
        if (!user) {
            navigate('/login');
            return;
        }
        setCurrentUser(JSON.parse(user));
    }, [navigate]);

    useEffect(() => {
        const today = new Date().getDay();
        if (today === 1) { // Monday
            setWorkerStats(prev => ({
                ...prev,
                workDaysThisWeek: 0,
                isActive: true
            }));
        }
    }, []);

    const handleLogout = () => {
        localStorage.removeItem('currentUser');
        navigate('/login');
    };

    const handleDeleteAccount = () => {
        // Get all workers
        const workers = JSON.parse(localStorage.getItem('workers') || '[]');
        // Filter out the current user
        const updatedWorkers = workers.filter((worker: any) => worker.id !== currentUser.id);
        // Update localStorage
        localStorage.setItem('workers', JSON.stringify(updatedWorkers));
        // Remove current user
        localStorage.removeItem('currentUser');
        // Navigate to home
        navigate('/');
    };

    if (!currentUser) return null;

    const navItems = [
        { id: 'jobs', label: 'Job Opportunities', icon: Briefcase },
        { id: 'myjobs', label: 'My Jobs', icon: Briefcase },
        { id: 'earnings', label: 'Earnings', icon: DollarSign },
        { id: 'profile', label: 'Profile', icon: User },
        { id: 'settings', label: 'Settings', icon: Settings }
    ];

    const sidebarItems = [
        { id: 'payments', label: 'Payments', icon: DollarSign },
        { id: 'notifications', label: 'Notifications', icon: Bell },
        { id: 'skills', label: 'Skill Development', icon: BookOpen },
        { id: 'reviews', label: 'Ratings & Reviews', icon: Star }
    ];

    const handleNotificationClick = (notification: { id: string; type: string; title: string; message: string; time: string; }) => {
        // Handle notification click
        setShowNotifications(false);
    };

    const handleUpdateProfile = () => {
        // Update user profile in localStorage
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
        // Update password in localStorage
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

    const updateWorkerStatus = (workedToday: boolean) => {
        setWorkerStats(prev => {
            const updatedStats = updateWorkerHistory({
                ...prev,
                id: currentUser.id
            }, workedToday);
            
            // Check for new notifications
            if (shouldNotifyWorker(updatedStats)) {
                const notification = generateWorkerNotification(updatedStats);
                setStatusNotifications(prev => [...prev, notification]);
            }
            
            return {
                ...updatedStats,
                isActive: !shouldDeactivateWorker(updatedStats)
            };
        });
    };

    const currentPayRate = getAdjustedPayRate({
        ...workerStats,
        id: currentUser.id
    }, workerStats.basePayRate);

    return (
        <div className="min-h-screen bg-[#FDF6E3]">
            {/* Sidebar */}
            <div className={`fixed inset-y-0 left-0 w-64 bg-[#EEE8D5] shadow-lg transform ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} transition-transform duration-300 ease-in-out z-50`}>
                <div className="p-4">
                    <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center space-x-2">
                            <Briefcase className="h-8 w-8" style={{ color: '#586E75' }} />
                            <span className="text-xl font-bold" style={{ color: '#586E75' }}>Pay-Day</span>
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
                                        <span className="text-[#586E75]">{currentUser.firstName}</span>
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
                        onClick={handleLogout}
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

                {/* Content */}
                <main className="container mx-auto px-6 py-8">
                    {/* Earnings Overview */}
                    <div className="bg-[#FDF6E3] rounded-lg shadow-md p-6 mb-8">
                        <h2 className="text-2xl font-bold mb-6" style={{ color: '#586E75' }}>Earnings Overview</h2>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                            <div className="bg-[#EEE8D5] p-4 rounded-lg">
                                <h3 className="text-sm font-medium text-[#586E75] mb-2">Total Earnings</h3>
                                <p className="text-2xl font-bold" style={{ color: '#B58900' }}>₹{earningsData.totalEarnings}</p>
                            </div>
                            <div className="bg-[#EEE8D5] p-4 rounded-lg">
                                <h3 className="text-sm font-medium text-[#586E75] mb-2">This Month</h3>
                                <p className="text-2xl font-bold" style={{ color: '#B58900' }}>₹{earningsData.thisMonth}</p>
                            </div>
                            <div className="bg-[#EEE8D5] p-4 rounded-lg">
                                <h3 className="text-sm font-medium text-[#586E75] mb-2">Weekly Average</h3>
                                <p className="text-2xl font-bold" style={{ color: '#B58900' }}>₹{earningsData.weeklyAverage}</p>
                            </div>
                            <div className="bg-[#EEE8D5] p-4 rounded-lg">
                                <h3 className="text-sm font-medium text-[#586E75] mb-2">Daily Average</h3>
                                <p className="text-2xl font-bold" style={{ color: '#B58900' }}>₹{earningsData.dailyAverage}</p>
                            </div>
                        </div>
                    </div>

                    {/* Earnings Chart */}
                    <div className="bg-[#FDF6E3] rounded-lg shadow-md p-6 mb-8">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-2xl font-bold" style={{ color: '#586E75' }}>Earnings Trend</h2>
                            <div className="flex space-x-2">
                                <button
                                    onClick={() => setSelectedTimeframe('week')}
                                    className={`px-4 py-2 rounded-full text-sm font-medium ${
                                        selectedTimeframe === 'week'
                                            ? 'bg-[#B58900] text-[#FDF6E3]'
                                            : 'text-[#586E75] hover:bg-[#EEE8D5]'
                                    }`}
                                >
                                    Week
                                </button>
                                <button
                                    onClick={() => setSelectedTimeframe('month')}
                                    className={`px-4 py-2 rounded-full text-sm font-medium ${
                                        selectedTimeframe === 'month'
                                            ? 'bg-[#B58900] text-[#FDF6E3]'
                                            : 'text-[#586E75] hover:bg-[#EEE8D5]'
                                    }`}
                                >
                                    Month
                                </button>
                                <button
                                    onClick={() => setSelectedTimeframe('year')}
                                    className={`px-4 py-2 rounded-full text-sm font-medium ${
                                        selectedTimeframe === 'year'
                                            ? 'bg-[#B58900] text-[#FDF6E3]'
                                            : 'text-[#586E75] hover:bg-[#EEE8D5]'
                                    }`}
                                >
                                    Year
                                </button>
                            </div>
                        </div>
                        <div className="h-80">
                            <Line data={earningsData.chartData} options={{
                                responsive: true,
                                maintainAspectRatio: false,
                                plugins: {
                                    legend: {
                                        labels: {
                                            color: '#586E75'
                                        }
                                    }
                                },
                                scales: {
                                    y: {
                                        grid: {
                                            color: '#EEE8D5'
                                        },
                                        ticks: {
                                            color: '#586E75'
                                        }
                                    },
                                    x: {
                                        grid: {
                                            color: '#EEE8D5'
                                        },
                                        ticks: {
                                            color: '#586E75'
                                        }
                                    }
                                }
                            }} />
                        </div>
                    </div>

                    {/* Recent Transactions */}
                    <div className="bg-[#FDF6E3] rounded-lg shadow-md p-6">
                        <h2 className="text-2xl font-bold mb-6" style={{ color: '#586E75' }}>Recent Transactions</h2>
                        <div className="space-y-4">
                            {earningsData.transactions.map((transaction) => (
                                <div key={transaction.id} className="flex items-center justify-between p-4 bg-[#EEE8D5] rounded-lg">
                                    <div className="flex items-center space-x-4">
                                        <div className="p-2 rounded-full bg-[#FDF6E3]">
                                            <DollarSign className="h-5 w-5" style={{ color: '#B58900' }} />
                                        </div>
                        <div>
                                            <h3 className="font-medium text-[#586E75]">Job Payment</h3>
                                            <p className="text-sm text-[#657B83]">{transaction.date}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold" style={{ color: '#B58900' }}>₹{transaction.amount}</p>
                                        <p className="text-sm text-[#657B83]">{transaction.status}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </main>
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
                                            {notification.type === 'job' ? (
                                                <Briefcase className="h-5 w-5" style={{ color: '#B58900' }} />
                                            ) : (
                                                <MessageSquare className="h-5 w-5" style={{ color: '#B58900' }} />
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
                                <label className="block text-sm font-medium text-[#586E75] mb-1">Age</label>
                                <input
                                    type="number"
                                    value={profileUpdates.age}
                                    onChange={(e) => setProfileUpdates({...profileUpdates, age: e.target.value})}
                                    className="w-full px-4 py-2 border border-[#EEE8D5] rounded-md focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                                    min="18"
                                    max="100"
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
        </div>
    );
};

export default WorkerDashboard;
