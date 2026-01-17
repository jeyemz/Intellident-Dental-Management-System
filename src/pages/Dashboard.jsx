import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { 
  Calendar, 
  Users, 
  Clock, 
  TrendingUp,
  MoreVertical,
  Video,
  MapPin
} from 'lucide-react';

const Dashboard = () => {
  const { token, user, logout } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState([
    { 
      icon: Calendar, 
      label: 'Today\'s Appointments', 
      value: '0', 
      change: 'Loading...',
      trend: 'neutral',
      color: 'bg-blue-50 text-blue-600'
    },
    { 
      icon: Users, 
      label: 'Total Patients', 
      value: '0', 
      change: 'Loading...',
      trend: 'neutral',
      color: 'bg-green-50 text-green-600'
    },
    { 
      icon: Clock, 
      label: 'Pending Appointments', 
      value: '0', 
      change: 'Loading...',
      trend: 'neutral',
      color: 'bg-orange-50 text-orange-600'
    },
    { 
      icon: TrendingUp, 
      label: 'Revenue (MTD)', 
      value: '$0', 
      change: 'Loading...',
      trend: 'neutral',
      color: 'bg-purple-50 text-purple-600'
    },
  ]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      fetchDashboardData();
    }
  }, [token]);

  const fetchDashboardData = async () => {
    if (!token) return;
    
    setLoading(true);
    try {
      // Fetch stats
      const statsResponse = await fetch('http://localhost:5001/api/dashboard/stats', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const statsData = await statsResponse.json();

      if (statsResponse.ok) {
        // Update stats
        setStats([
          { 
            icon: Calendar, 
            label: 'Today\'s Appointments', 
            value: statsData.today_appointments.toString(), 
            change: statsData.appointments_change >= 0 
              ? `+${statsData.appointments_change} from yesterday` 
              : `${statsData.appointments_change} from yesterday`,
            trend: statsData.appointments_change >= 0 ? 'up' : 'down',
            color: 'bg-blue-50 text-blue-600'
          },
          { 
            icon: Users, 
            label: 'Total Patients', 
            value: statsData.total_patients.toLocaleString(), 
            change: `+${statsData.patients_this_week} this week`,
            trend: 'up',
            color: 'bg-green-50 text-green-600'
          },
          { 
            icon: Clock, 
            label: 'Pending Appointments', 
            value: statsData.pending_appointments.toString(), 
            change: 'Need confirmation',
            trend: 'neutral',
            color: 'bg-orange-50 text-orange-600'
          },
          { 
            icon: TrendingUp, 
            label: 'Revenue (MTD)', 
            value: `$${statsData.revenue_mtd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 
            change: statsData.revenue_change >= 0 
              ? `+${statsData.revenue_change.toFixed(1)}% vs last month` 
              : `${statsData.revenue_change.toFixed(1)}% vs last month`,
            trend: statsData.revenue_change >= 0 ? 'up' : 'down',
            color: 'bg-purple-50 text-purple-600'
          },
        ]);
      } else {
        // Check if token has expired
        if (statsResponse.status === 401 && (statsData.message === 'Token has expired' || statsData.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
      }

      // Fetch today's appointments
      const appointmentsResponse = await fetch('http://localhost:5001/api/dashboard/today-appointments', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const appointmentsData = await appointmentsResponse.json();

      if (appointmentsResponse.ok) {
        setAppointments(appointmentsData.appointments || []);
      } else {
        // Check if token has expired
        if (appointmentsResponse.status === 401 && (appointmentsData.message === 'Token has expired' || appointmentsData.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
      }
    } catch (err) {
      console.error('Fetch dashboard data error:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-100 text-green-700';
      case 'pending':
        return 'bg-orange-100 text-orange-700';
      case 'in-progress':
        return 'bg-blue-100 text-blue-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 mt-1">
            Welcome back, {user ? `${user.first_name} ${user.last_name}` : 'User'}
          </p>
        </div>
        <button 
          onClick={() => navigate(user?.role === 'patient' ? '/patient/appointments' : '/appointments')}
          className="px-4 py-2 rounded-lg text-white font-medium transition-colors flex items-center space-x-2"
          style={{ backgroundColor: '#0047ff' }}
          onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
          onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
        >
          <Calendar className="w-4 h-4" />
          <span>{user?.role === 'patient' ? 'Schedule Appointment' : 'New Appointment'}</span>
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => (
          <div key={index} className="bg-white rounded-lg p-6 border border-gray-200 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-lg ${stat.color}`}>
                <stat.icon className="w-6 h-6" />
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-gray-600">{stat.label}</p>
              <p className="text-3xl font-semibold text-gray-900">{stat.value}</p>
              <p className="text-xs text-gray-500">{stat.change}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Today's Appointments */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Today's Appointments</h2>
          <button 
            onClick={() => navigate('/appointments')}
            className="text-sm font-medium hover:underline transition-colors"
            style={{ color: '#0047ff' }}
            onMouseEnter={(e) => e.target.style.color = '#0038e6'}
            onMouseLeave={(e) => e.target.style.color = '#0047ff'}
          >
            View All
          </button>
        </div>
        {loading ? (
          <div className="p-8 text-center">
            <p className="text-gray-500">Loading appointments...</p>
          </div>
        ) : appointments.length === 0 ? (
          <div className="p-8 text-center">
            <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-500">No appointments scheduled for today</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {appointments.map((appointment) => (
              <div key={appointment.id} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4 flex-1">
                    <div className="text-center min-w-[80px]">
                      <p className="text-sm font-semibold text-gray-900">{appointment.time}</p>
                      <p className="text-xs text-gray-500">{appointment.duration}</p>
                    </div>
                    
                    <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                      <span className="text-sm font-medium text-gray-600">
                        {appointment.patient.split(' ').map(n => n[0]).join('').toUpperCase()}
                      </span>
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <p className="text-sm font-medium text-gray-900">{appointment.patient}</p>
                        {appointment.isOnline && (
                          <Video className="w-4 h-4 text-blue-600" />
                        )}
                      </div>
                      <p className="text-sm text-gray-500">{appointment.type}</p>
                    </div>
                    
                    <div>
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(appointment.status)}`}>
                        {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1).replace('-', ' ')}
                      </span>
                    </div>
                  </div>
                  
                  <button 
                    onClick={() => navigate('/appointments')}
                    className="ml-4 p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
                  >
                    <MoreVertical className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg p-6 border border-gray-200 hover:shadow-md transition-shadow">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Quick Stats</h3>
          <p className="text-sm text-gray-600 mb-4">Average wait time: 8 minutes</p>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Checkups</span>
              <span className="font-medium">45%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div className="bg-primary-600 h-2 rounded-full" style={{ width: '45%' }}></div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 border border-gray-200 hover:shadow-md transition-shadow">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Treatment Types</h3>
          <p className="text-sm text-gray-600 mb-4">This week's distribution</p>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Procedures</span>
              <span className="font-medium">32%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div className="bg-green-600 h-2 rounded-full" style={{ width: '32%' }}></div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 border border-gray-200 hover:shadow-md transition-shadow">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Patient Satisfaction</h3>
          <p className="text-sm text-gray-600 mb-4">Based on recent feedback</p>
          <div className="flex items-end space-x-1">
            <div className="text-3xl font-bold text-gray-900">4.8</div>
            <div className="text-yellow-500 text-lg mb-1">★★★★★</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
