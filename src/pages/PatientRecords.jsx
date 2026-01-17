import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FileText, Calendar, User, Search, AlertCircle } from 'lucide-react';

const PatientRecords = () => {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchRecords();
  }, [searchTerm]);

  const fetchRecords = async () => {
    if (!token) return;
    
    setLoading(true);
    setError('');
    try {
      const response = await fetch('http://localhost:5001/api/patient/records', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        let filtered = data.records || [];
        
        if (searchTerm) {
          const search = searchTerm.toLowerCase();
          filtered = filtered.filter(record => 
            record.treatment_type.toLowerCase().includes(search) ||
            record.diagnosis.toLowerCase().includes(search) ||
            record.doctor_name.toLowerCase().includes(search)
          );
        }
        
        setRecords(filtered);
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        setError(data.message || 'Failed to fetch records');
      }
    } catch (err) {
      console.error('Fetch records error:', err);
      setError('Unable to connect to server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Medical Records</h1>
        <p className="text-gray-600 mt-1">View your medical history and treatment records</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center space-x-2">
          <AlertCircle className="w-5 h-5" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search records..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>
        </div>

        {loading ? (
          <div className="text-center py-8 text-gray-500">Loading records...</div>
        ) : records.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No medical records found</div>
        ) : (
          <div className="space-y-4">
            {records.map((record) => (
              <div key={record.id} className="border border-gray-200 rounded-lg p-5 hover:bg-gray-50">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-gray-900 text-lg">{record.treatment_type}</h3>
                    <div className="flex items-center space-x-4 mt-1 text-sm text-gray-600">
                      <div className="flex items-center space-x-1">
                        <Calendar className="w-4 h-4" />
                        <span>{new Date(record.record_date).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <User className="w-4 h-4" />
                        <span>{record.doctor_name || 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {record.diagnosis && (
                  <div className="mb-3">
                    <h4 className="text-sm font-medium text-gray-700 mb-1">Diagnosis:</h4>
                    <p className="text-sm text-gray-600">{record.diagnosis}</p>
                  </div>
                )}

                {record.treatment_details && (
                  <div className="mb-3">
                    <h4 className="text-sm font-medium text-gray-700 mb-1">Treatment Details:</h4>
                    <p className="text-sm text-gray-600">{record.treatment_details}</p>
                  </div>
                )}

                {record.prescriptions && (
                  <div className="mb-3">
                    <h4 className="text-sm font-medium text-gray-700 mb-1">Prescriptions:</h4>
                    <p className="text-sm text-gray-600">{record.prescriptions}</p>
                  </div>
                )}

                {record.procedures && (
                  <div className="mb-3">
                    <h4 className="text-sm font-medium text-gray-700 mb-1">Procedures:</h4>
                    <p className="text-sm text-gray-600">{record.procedures}</p>
                  </div>
                )}

                {record.notes && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-1">Notes:</h4>
                    <p className="text-sm text-gray-600">{record.notes}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PatientRecords;
