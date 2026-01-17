import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, 
  Calendar, 
  Users, 
  FileText, 
  DollarSign,
  Settings,
  Stethoscope,
  Shield,
  User
} from 'lucide-react';

const Sidebar = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isPatient = user?.role === 'patient';
  const isDentist = user?.role === 'dentist';

  // Admin and Dentist menu items
  const staffNavItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/', adminOnly: false },
    { icon: Calendar, label: 'Appointments', path: '/appointments', adminOnly: false },
    { icon: Users, label: 'Patients', path: '/patients', adminOnly: false },
    { icon: FileText, label: 'Records', path: '/records', adminOnly: false },
    { icon: DollarSign, label: 'Billing', path: '/billing', adminOnly: false },
    { icon: Shield, label: 'User Management', path: '/users', adminOnly: true },
    { icon: Settings, label: 'Settings', path: '/settings', adminOnly: false },
  ];

  // Patient menu items
  const patientNavItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/', patientOnly: true },
    { icon: Calendar, label: 'My Appointments', path: '/patient/appointments', patientOnly: true },
    { icon: FileText, label: 'My Records', path: '/patient/records', patientOnly: true },
    { icon: DollarSign, label: 'My Billing', path: '/patient/billing', patientOnly: true },
    { icon: User, label: 'My Profile', path: '/patient/profile', patientOnly: true },
  ];

  // Filter based on role
  let filteredNavItems;
  if (isPatient) {
    filteredNavItems = patientNavItems;
  } else {
    filteredNavItems = staffNavItems.filter(item => !item.adminOnly || isAdmin);
  }

  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
      <div className="h-16 flex items-center px-6 border-b border-gray-200">
        <div className="flex items-center space-x-2">
          <Stethoscope className="w-8 h-8 text-primary-600" />
          <span className="text-xl font-semibold text-gray-800">IntelliDent</span>
        </div>
      </div>
      
      <nav className="flex-1 px-4 py-6 space-y-1">
        {filteredNavItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                isActive
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`
            }
          >
            <item.icon className="w-5 h-5" />
            <span className="font-medium">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
};

export default Sidebar;
