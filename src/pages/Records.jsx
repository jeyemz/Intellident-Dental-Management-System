import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  FileText, 
  Search, 
  User,
  Calendar,
  AlertTriangle,
  Phone,
  Mail,
  MapPin,
  Heart,
  Pill,
  X,
  ChevronDown,
  ChevronUp,
  Plus,
  Edit,
  Trash2,
  Save
} from 'lucide-react';

const Records = () => {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [expandedSections, setExpandedSections] = useState({});
  const [medicalRecords, setMedicalRecords] = useState([]);
  const [showRecordForm, setShowRecordForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [recordFormData, setRecordFormData] = useState({
    patient_id: '',
    record_date: '',
    treatment_type: '',
    diagnosis: '',
    treatment_details: '',
    prescriptions: '',
    procedures: '',
    notes: ''
  });

  // Fetch patients and appointments
  useEffect(() => {
    if (token) {
      fetchPatients();
      fetchAppointments();
    }
  }, [token]);

  // Debounce search
  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => {
      fetchPatients();
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  const fetchPatients = async () => {
    if (!token) return;
    
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (searchTerm) {
        params.append('search', searchTerm);
      }
      
      const response = await fetch(`http://localhost:5001/api/patients?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        setPatients(data.patients || []);
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        setError(data.message || 'Failed to fetch patients');
      }
    } catch (err) {
      console.error('Fetch patients error:', err);
      setError('Unable to connect to server');
    } finally {
      setLoading(false);
    }
  };

  const fetchAppointments = async () => {
    if (!token) return;
    
    try {
      const response = await fetch('http://localhost:5001/api/appointments', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        setAppointments(data.appointments || []);
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
      }
    } catch (err) {
      console.error('Fetch appointments error:', err);
    }
  };

  const fetchPatientDetails = async (patientId) => {
    if (!token) return;
    
    try {
      const response = await fetch(`http://localhost:5001/api/patients/${patientId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        setSelectedPatient(data.patient);
        // Fetch medical records for this patient
        fetchMedicalRecords(data.patient.patient_id);
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        alert(data.message || 'Failed to fetch patient details');
      }
    } catch (err) {
      console.error('Fetch patient details error:', err);
      alert('Unable to connect to server');
    }
  };

  const fetchMedicalRecords = async (patientId) => {
    if (!token || !patientId) return;
    
    try {
      const response = await fetch(`http://localhost:5001/api/medical-records?patient_id=${patientId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        setMedicalRecords(data.records || []);
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
      }
    } catch (err) {
      console.error('Fetch medical records error:', err);
    }
  };

  const handlePatientSelect = (patient) => {
    fetchPatientDetails(patient.id);
  };

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const getPatientAppointments = (patientId) => {
    if (!selectedPatient) return [];
    return appointments.filter(apt => 
      apt.patientId === selectedPatient.patient_id || 
      apt.patient?.toLowerCase().includes(selectedPatient.first_name.toLowerCase()) ||
      apt.patient?.toLowerCase().includes(selectedPatient.last_name.toLowerCase())
    );
  };

  const handleRecordInputChange = (e) => {
    const { name, value } = e.target;
    setRecordFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleRecordSubmit = async (e) => {
    e.preventDefault();
    
    if (!token) {
      alert('Please login to manage medical records');
      return;
    }

    try {
      const url = editingRecord 
        ? `http://localhost:5001/api/medical-records/${editingRecord.id}`
        : 'http://localhost:5001/api/medical-records';
      
      const method = editingRecord ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(recordFormData),
      });

      const data = await response.json();

      if (response.ok) {
        resetRecordForm();
        if (selectedPatient) {
          fetchMedicalRecords(selectedPatient.patient_id);
        }
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        alert(data.message || 'Failed to save medical record');
      }
    } catch (err) {
      console.error('Save medical record error:', err);
      alert('Unable to connect to server');
    }
  };

  const handleEditRecord = (record) => {
    setEditingRecord(record);
    setRecordFormData({
      patient_id: record.patient_id,
      record_date: record.record_date,
      treatment_type: record.treatment_type,
      diagnosis: record.diagnosis || '',
      treatment_details: record.treatment_details || '',
      prescriptions: record.prescriptions || '',
      procedures: record.procedures || '',
      notes: record.notes || ''
    });
    setShowRecordForm(true);
  };

  const handleDeleteRecord = async (recordId) => {
    if (!token) {
      alert('Please login to delete medical records');
      return;
    }

    if (!window.confirm('Are you sure you want to delete this medical record? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:5001/api/medical-records/${recordId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        if (selectedPatient) {
          fetchMedicalRecords(selectedPatient.patient_id);
        }
      } else {
        // Check if token has expired
        if (response.status === 401 && (data.message === 'Token has expired' || data.message === 'Token is invalid')) {
          logout();
          navigate('/login', { replace: true });
          alert('Your session has expired. Please log in again.');
          return;
        }
        alert(data.message || 'Failed to delete medical record');
      }
    } catch (err) {
      console.error('Delete medical record error:', err);
      alert('Unable to connect to server');
    }
  };

  const resetRecordForm = () => {
    setRecordFormData({
      patient_id: '',
      record_date: '',
      treatment_type: '',
      diagnosis: '',
      treatment_details: '',
      prescriptions: '',
      procedures: '',
      notes: ''
    });
    setEditingRecord(null);
    setShowRecordForm(false);
  };

  const treatmentTypes = [
    'Routine Checkup',
    'Teeth Cleaning',
    'Root Canal',
    'Filling',
    'Extraction',
    'Crown Placement',
    'Bridge',
    'Dentures',
    'Orthodontic Treatment',
    'Gum Treatment',
    'Oral Surgery',
    'Emergency Treatment',
    'Consultation',
    'Follow-up',
    'Other'
  ];

  const calculateAge = (dateOfBirth) => {
    if (!dateOfBirth) return null;
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Medical Records</h1>
        <p className="text-gray-500 mt-1">Access patient medical histories</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Patients List */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg border border-gray-200">
            <div className="p-4 border-b border-gray-200">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search patients..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
            </div>
            <div className="divide-y divide-gray-200 max-h-[600px] overflow-y-auto">
              {loading ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-gray-500">Loading patients...</p>
                </div>
              ) : error ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-red-500 text-sm">{error}</p>
                </div>
              ) : patients.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <User className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-500 text-sm">No patients found</p>
                </div>
              ) : (
                patients.map((patient) => (
                  <button
                    key={patient.id}
                    onClick={() => handlePatientSelect(patient)}
                    className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors ${
                      selectedPatient?.id === patient.id ? 'bg-blue-50 border-l-4 border-blue-600' : ''
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                        <User className="w-5 h-5 text-gray-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {patient.full_name}
                        </p>
                        <p className="text-xs text-gray-500">{patient.patient_id}</p>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Patient Medical Record Details */}
        <div className="lg:col-span-2">
          {selectedPatient ? (
            <div className="space-y-4">
              {/* Patient Header */}
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-4">
                    <div className="w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center">
                      <User className="w-8 h-8 text-gray-600" />
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold text-gray-900">
                        {selectedPatient.first_name} {selectedPatient.last_name}
                      </h2>
                      <p className="text-sm text-gray-500">Patient ID: {selectedPatient.patient_id}</p>
                      {selectedPatient.date_of_birth && (
                        <p className="text-sm text-gray-500">
                          Age: {calculateAge(selectedPatient.date_of_birth)} years
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Contact Information */}
                <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-gray-200">
                  {selectedPatient.email && (
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <Mail className="w-4 h-4" />
                      <span>{selectedPatient.email}</span>
                    </div>
                  )}
                  {selectedPatient.phone && (
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <Phone className="w-4 h-4" />
                      <span>{selectedPatient.phone}</span>
                    </div>
                  )}
                  {selectedPatient.address && (
                    <div className="flex items-start space-x-2 text-sm text-gray-600 col-span-2">
                      <MapPin className="w-4 h-4 mt-0.5" />
                      <span>{selectedPatient.address}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Medical History Section */}
              <div className="bg-white rounded-lg border border-gray-200">
                <button
                  onClick={() => toggleSection('medical_history')}
                  className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <FileText className="w-5 h-5 text-gray-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Medical History</h3>
                  </div>
                  {expandedSections.medical_history ? (
                    <ChevronUp className="w-5 h-5 text-gray-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  )}
                </button>
                {expandedSections.medical_history && (
                  <div className="px-6 py-4 border-t border-gray-200">
                    {selectedPatient.medical_history ? (
                      <div className="prose max-w-none">
                        <p className="text-sm text-gray-700 whitespace-pre-wrap">
                          {selectedPatient.medical_history}
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500 italic">No medical history recorded</p>
                    )}
                  </div>
                )}
              </div>

              {/* Allergies Section */}
              <div className="bg-white rounded-lg border border-gray-200">
                <button
                  onClick={() => toggleSection('allergies')}
                  className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Allergies</h3>
                  </div>
                  {expandedSections.allergies ? (
                    <ChevronUp className="w-5 h-5 text-gray-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  )}
                </button>
                {expandedSections.allergies && (
                  <div className="px-6 py-4 border-t border-gray-200">
                    {selectedPatient.allergies ? (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                        <p className="text-sm text-red-800 whitespace-pre-wrap">
                          {selectedPatient.allergies}
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500 italic">No known allergies</p>
                    )}
                  </div>
                )}
              </div>

              {/* Insurance Information */}
              {(selectedPatient.insurance_provider || selectedPatient.insurance_number) && (
                <div className="bg-white rounded-lg border border-gray-200">
                  <button
                    onClick={() => toggleSection('insurance')}
                    className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <Heart className="w-5 h-5 text-gray-600" />
                      <h3 className="text-lg font-semibold text-gray-900">Insurance Information</h3>
                    </div>
                    {expandedSections.insurance ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                  {expandedSections.insurance && (
                    <div className="px-6 py-4 border-t border-gray-200 space-y-2">
                      {selectedPatient.insurance_provider && (
                        <div>
                          <p className="text-xs text-gray-500">Provider</p>
                          <p className="text-sm font-medium text-gray-900">
                            {selectedPatient.insurance_provider}
                          </p>
                        </div>
                      )}
                      {selectedPatient.insurance_number && (
                        <div>
                          <p className="text-xs text-gray-500">Policy Number</p>
                          <p className="text-sm font-medium text-gray-900">
                            {selectedPatient.insurance_number}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Emergency Contact */}
              {(selectedPatient.emergency_contact_name || selectedPatient.emergency_contact_phone) && (
                <div className="bg-white rounded-lg border border-gray-200">
                  <button
                    onClick={() => toggleSection('emergency')}
                    className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <Phone className="w-5 h-5 text-gray-600" />
                      <h3 className="text-lg font-semibold text-gray-900">Emergency Contact</h3>
                    </div>
                    {expandedSections.emergency ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                  {expandedSections.emergency && (
                    <div className="px-6 py-4 border-t border-gray-200 space-y-2">
                      {selectedPatient.emergency_contact_name && (
                        <div>
                          <p className="text-xs text-gray-500">Contact Name</p>
                          <p className="text-sm font-medium text-gray-900">
                            {selectedPatient.emergency_contact_name}
                          </p>
                        </div>
                      )}
                      {selectedPatient.emergency_contact_phone && (
                        <div>
                          <p className="text-xs text-gray-500">Contact Phone</p>
                          <p className="text-sm font-medium text-gray-900">
                            {selectedPatient.emergency_contact_phone}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Medical Records Section */}
              <div className="bg-white rounded-lg border border-gray-200">
                <div className="px-6 py-4 flex items-center justify-between border-b border-gray-200">
                  <button
                    onClick={() => toggleSection('medical_records')}
                    className="flex items-center space-x-3 flex-1 text-left hover:bg-gray-50 -mx-6 -my-4 px-6 py-4"
                  >
                    <FileText className="w-5 h-5 text-gray-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Medical Records</h3>
                    {medicalRecords.length > 0 && (
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                        {medicalRecords.length}
                      </span>
                    )}
                    {expandedSections.medical_records ? (
                      <ChevronUp className="w-5 h-5 text-gray-400 ml-auto" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400 ml-auto" />
                    )}
                  </button>
                  <button
                    onClick={() => {
                      setRecordFormData(prev => ({ ...prev, patient_id: selectedPatient.patient_id, record_date: new Date().toISOString().split('T')[0] }));
                      setShowRecordForm(true);
                    }}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Add Medical Record"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                {expandedSections.medical_records && (
                  <div className="px-6 py-4 border-t border-gray-200">
                    {medicalRecords.length === 0 ? (
                      <p className="text-sm text-gray-500 italic">No medical records found</p>
                    ) : (
                      <div className="space-y-4">
                        {medicalRecords.map((record) => (
                          <div key={record.id} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                            <div className="flex items-start justify-between mb-3">
                              <div>
                                <div className="flex items-center space-x-2 mb-1">
                                  <p className="text-sm font-semibold text-gray-900">
                                    {new Date(record.record_date).toLocaleDateString('en-US', {
                                      month: 'long',
                                      day: 'numeric',
                                      year: 'numeric'
                                    })}
                                  </p>
                                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                                    {record.treatment_type}
                                  </span>
                                </div>
                                {(record.dentist_name || record.doctor_name) && (
                                  <p className="text-xs text-blue-600 font-medium flex items-center space-x-1">
                                    <Stethoscope className="w-3 h-3" />
                                    <span>{record.dentist_name || `Dr. ${record.doctor_name}`}</span>
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center space-x-2">
                                <button
                                  onClick={() => handleEditRecord(record)}
                                  className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                  title="Edit record"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteRecord(record.id)}
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                                  title="Delete record"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            {record.diagnosis && (
                              <div className="mb-2">
                                <p className="text-xs font-medium text-gray-500 mb-1">Diagnosis:</p>
                                <p className="text-sm text-gray-700">{record.diagnosis}</p>
                              </div>
                            )}
                            {record.treatment_details && (
                              <div className="mb-2">
                                <p className="text-xs font-medium text-gray-500 mb-1">Treatment Details:</p>
                                <p className="text-sm text-gray-700 whitespace-pre-wrap">{record.treatment_details}</p>
                              </div>
                            )}
                            {record.procedures && (
                              <div className="mb-2">
                                <p className="text-xs font-medium text-gray-500 mb-1">Procedures:</p>
                                <p className="text-sm text-gray-700 whitespace-pre-wrap">{record.procedures}</p>
                              </div>
                            )}
                            {record.prescriptions && (
                              <div className="mb-2">
                                <p className="text-xs font-medium text-gray-500 mb-1">Prescriptions:</p>
                                <p className="text-sm text-gray-700 whitespace-pre-wrap">{record.prescriptions}</p>
                              </div>
                            )}
                            {record.notes && (
                              <div>
                                <p className="text-xs font-medium text-gray-500 mb-1">Notes:</p>
                                <p className="text-sm text-gray-700 whitespace-pre-wrap">{record.notes}</p>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Appointment History */}
              <div className="bg-white rounded-lg border border-gray-200">
                <button
                  onClick={() => toggleSection('appointments')}
                  className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <Calendar className="w-5 h-5 text-gray-600" />
                    <h3 className="text-lg font-semibold text-gray-900">Appointment History</h3>
                    {getPatientAppointments(selectedPatient.id).length > 0 && (
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                        {getPatientAppointments(selectedPatient.id).length}
                      </span>
                    )}
                  </div>
                  {expandedSections.appointments ? (
                    <ChevronUp className="w-5 h-5 text-gray-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  )}
                </button>
                {expandedSections.appointments && (
                  <div className="px-6 py-4 border-t border-gray-200">
                    {getPatientAppointments(selectedPatient.id).length > 0 ? (
                      <div className="space-y-3">
                        {getPatientAppointments(selectedPatient.id).map((apt) => (
                          <div key={apt.id} className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                            <div className="flex items-center justify-between mb-2">
                              <div>
                                <p className="text-sm font-medium text-gray-900">
                                  {new Date(apt.date).toLocaleDateString('en-US', {
                                    month: 'long',
                                    day: 'numeric',
                                    year: 'numeric'
                                  })}
                                </p>
                                <p className="text-xs text-gray-500">{apt.time}</p>
                              </div>
                              <span className={`text-xs px-2 py-1 rounded-full ${
                                apt.status === 'completed' ? 'bg-green-100 text-green-700' :
                                apt.status === 'confirmed' ? 'bg-blue-100 text-blue-700' :
                                apt.status === 'pending' ? 'bg-orange-100 text-orange-700' :
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {apt.status}
                              </span>
                            </div>
                            <p className="text-sm text-gray-700">{apt.type}</p>
                            {apt.notes && (
                              <p className="text-xs text-gray-500 mt-1">{apt.notes}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500 italic">No appointment history</p>
                    )}
                  </div>
                )}
              </div>

              {/* Notes */}
              {selectedPatient.notes && (
                <div className="bg-white rounded-lg border border-gray-200">
                  <button
                    onClick={() => toggleSection('notes')}
                    className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <FileText className="w-5 h-5 text-gray-600" />
                      <h3 className="text-lg font-semibold text-gray-900">Additional Notes</h3>
                    </div>
                    {expandedSections.notes ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                  {expandedSections.notes && (
                    <div className="px-6 py-4 border-t border-gray-200">
                      <p className="text-sm text-gray-700 whitespace-pre-wrap">
                        {selectedPatient.notes}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Medical Record Form */}
              {showRecordForm && (
                <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">
                      {editingRecord ? 'Edit Medical Record' : 'Add Medical Record'}
                    </h3>
                    <button
                      onClick={resetRecordForm}
                      className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <form onSubmit={handleRecordSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Record Date <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="date"
                          name="record_date"
                          value={recordFormData.record_date}
                          onChange={handleRecordInputChange}
                          required
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Treatment Type <span className="text-red-500">*</span>
                        </label>
                        <select
                          name="treatment_type"
                          value={recordFormData.treatment_type}
                          onChange={handleRecordInputChange}
                          required
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        >
                          <option value="">Select treatment type</option>
                          {treatmentTypes.map(type => (
                            <option key={type} value={type}>{type}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Diagnosis
                      </label>
                      <textarea
                        name="diagnosis"
                        value={recordFormData.diagnosis}
                        onChange={handleRecordInputChange}
                        rows="2"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        placeholder="Enter diagnosis..."
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Treatment Details
                      </label>
                      <textarea
                        name="treatment_details"
                        value={recordFormData.treatment_details}
                        onChange={handleRecordInputChange}
                        rows="3"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        placeholder="Describe the treatment provided..."
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Procedures Performed
                      </label>
                      <textarea
                        name="procedures"
                        value={recordFormData.procedures}
                        onChange={handleRecordInputChange}
                        rows="2"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        placeholder="List procedures performed..."
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Prescriptions
                      </label>
                      <textarea
                        name="prescriptions"
                        value={recordFormData.prescriptions}
                        onChange={handleRecordInputChange}
                        rows="2"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        placeholder="List prescribed medications..."
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Additional Notes
                      </label>
                      <textarea
                        name="notes"
                        value={recordFormData.notes}
                        onChange={handleRecordInputChange}
                        rows="2"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                        placeholder="Additional notes..."
                      />
                    </div>
                    <div className="flex justify-end space-x-3 pt-4">
                      <button
                        type="button"
                        onClick={resetRecordForm}
                        className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg text-white font-medium transition-colors flex items-center space-x-2"
                        style={{ backgroundColor: '#0047ff' }}
                        onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
                        onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
                      >
                        <Save className="w-5 h-5" />
                        <span>{editingRecord ? 'Update Record' : 'Add Record'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
              <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Select a Patient</h3>
              <p className="text-gray-500">Choose a patient from the list to view their medical records</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Records;
