var SB = (typeof window !== 'undefined') ? (window.SB = window.SB || {}) : {};

(function () {
// Seed data, catalogue, courses and label maps (BACKEND_SCHEMA sections 2-4)
function sk(name, level) { return { name: name, level: level }; }
function rq(name, need, minLevel) { return { name: name, need: need === 'E' ? 'Essential' : 'Desirable', minLevel: minLevel }; }
var B = 'Beginner', I = 'Intermediate', A = 'Advanced';

SB.data = {
  LEVELS: ['Beginner', 'Intermediate', 'Advanced'],
  NEEDS: ['Essential', 'Desirable'],
  skills: [
    { name: 'Python', ar: 'بايثون' }, { name: 'SQL', ar: 'SQL' }, { name: 'Excel', ar: 'إكسل' },
    { name: 'Data Analysis', ar: 'تحليل البيانات' }, { name: 'Power BI', ar: 'باور بي آي' },
    { name: 'JavaScript', ar: 'جافاسكريبت' }, { name: 'Communication', ar: 'التواصل' },
    { name: 'Customer Service', ar: 'خدمة العملاء' }, { name: 'English', ar: 'اللغة الإنجليزية' },
    { name: 'Arabic Writing', ar: 'الكتابة العربية' }, { name: 'Project Management', ar: 'إدارة المشاريع' },
    { name: 'Accounting', ar: 'المحاسبة' }, { name: 'Supply Chain', ar: 'سلاسل الإمداد' },
    { name: 'Networking', ar: 'الشبكات' }, { name: 'Cybersecurity', ar: 'الأمن السيبراني' },
    { name: 'Teamwork', ar: 'العمل الجماعي' }, { name: 'Safety (HSE)', ar: 'السلامة والصحة المهنية' },
    { name: 'Digital Marketing', ar: 'التسويق الرقمي' }, { name: 'Problem Solving', ar: 'حل المشكلات' },
    { name: 'Hospitality', ar: 'الضيافة' }
  ],
  labels: {
    sectors: { 'Energy': 'الطاقة', 'Technology': 'التقنية', 'Logistics': 'الخدمات اللوجستية', 'Retail': 'التجزئة', 'Finance': 'المالية', 'Tourism': 'السياحة', 'Telecom': 'الاتصالات' },
    locations: { 'Muscat': 'مسقط', 'Sohar': 'صحار', 'Salalah': 'صلالة', 'Duqm': 'الدقم' },
    types: { 'Job': 'وظيفة', 'Internship': 'تدريب' },
    levels: { 'Beginner': 'مبتدئ', 'Intermediate': 'متوسط', 'Advanced': 'متقدم' },
    needs: { 'Essential': 'أساسية', 'Desirable': 'مرغوبة' },
    status: { 'met': { en: 'Met', ar: 'مستوفاة' }, 'below': { en: 'Below level', ar: 'أقل من المطلوب' }, 'missing': { en: 'Missing', ar: 'مفقودة' } }
  },
  visionSectors: ['Energy', 'Logistics', 'Tourism'],
  courses: {
    'python': { course: 'Python for Everybody', provider: 'Coursera (University of Michigan)', cost: 'Free to audit' },
    'javascript': { course: 'JavaScript Algorithms and Data Structures', provider: 'freeCodeCamp', cost: 'Free' },
    'sql': { course: 'Intro to SQL', provider: 'Kaggle Learn', cost: 'Free' },
    'excel': { course: 'Excel video training', provider: 'Microsoft Support', cost: 'Free' },
    'data analysis': { course: 'Data Analysis with Python', provider: 'freeCodeCamp', cost: 'Free' },
    'power bi': { course: 'Get started with Power BI', provider: 'Microsoft Learn', cost: 'Free' },
    'english': { course: 'English for Career Development', provider: 'Coursera (University of Pennsylvania)', cost: 'Free to audit' },
    'cybersecurity': { course: 'Introduction to Cybersecurity', provider: 'Cisco Networking Academy', cost: 'Free' },
    'networking': { course: 'Networking Basics', provider: 'Cisco Networking Academy', cost: 'Free' },
    'project management': { course: 'Google Project Management', provider: 'Coursera', cost: 'Paid' }
  },
  seedStudents: [
    { id: 's1', name: 'Aisha Al Balushi', major: 'Computer Science', skills: [sk('Python', I), sk('SQL', B), sk('JavaScript', I), sk('Excel', I), sk('English', A), sk('Teamwork', A), sk('Problem Solving', I)] },
    { id: 's2', name: 'Khalid Al Harthi', major: 'Logistics and Supply Chain', skills: [sk('Supply Chain', I), sk('Excel', B), sk('Communication', I), sk('English', I), sk('Safety (HSE)', B), sk('Teamwork', I)] },
    { id: 's3', name: 'Maryam Al Hinai', major: 'Business and Finance', skills: [sk('Accounting', I), sk('Excel', A), sk('English', A), sk('Communication', A), sk('Customer Service', I), sk('Data Analysis', B)] }
  ],
  seedListings: [
    { id: 'l1', title: 'Junior Data Analyst', sector: 'Energy', location: 'Muscat', type: 'Job', omanisation: false, ar: { title: 'محلل بيانات مبتدئ' },
      skills: [rq('Excel', 'E', I), rq('SQL', 'E', I), rq('Data Analysis', 'E', B), rq('Power BI', 'D', B), rq('English', 'D', I)] },
    { id: 'l2', title: 'Software Developer Intern', sector: 'Technology', location: 'Muscat', type: 'Internship', omanisation: false, ar: { title: 'متدرب مطور برمجيات' },
      skills: [rq('JavaScript', 'E', I), rq('Python', 'E', B), rq('Problem Solving', 'E', I), rq('SQL', 'D', B), rq('Teamwork', 'D', I)] },
    { id: 'l3', title: 'Logistics Coordinator', sector: 'Logistics', location: 'Sohar', type: 'Job', omanisation: false, ar: { title: 'منسق لوجستي' },
      skills: [rq('Supply Chain', 'E', I), rq('Excel', 'E', B), rq('Communication', 'E', I), rq('English', 'D', I), rq('Safety (HSE)', 'D', B)] },
    { id: 'l4', title: 'Customer Experience Intern', sector: 'Retail', location: 'Muscat', type: 'Internship', omanisation: false, ar: { title: 'متدرب تجربة العملاء' },
      skills: [rq('Customer Service', 'E', I), rq('Communication', 'E', A), rq('Arabic Writing', 'D', I), rq('English', 'D', B)] },
    { id: 'l5', title: 'Junior Accountant', sector: 'Finance', location: 'Muscat', type: 'Job', omanisation: false, ar: { title: 'محاسب مبتدئ' },
      skills: [rq('Accounting', 'E', I), rq('Excel', 'E', I), rq('English', 'D', B), rq('Data Analysis', 'D', B)] },
    { id: 'l6', title: 'Guest Services Trainee', sector: 'Tourism', location: 'Salalah', type: 'Internship', omanisation: false, ar: { title: 'متدرب خدمات الضيوف' },
      skills: [rq('Hospitality', 'E', B), rq('English', 'E', I), rq('Customer Service', 'E', B), rq('Communication', 'D', I), rq('Teamwork', 'D', B)] },
    { id: 'l7', title: 'Network Support Technician', sector: 'Telecom', location: 'Duqm', type: 'Job', omanisation: false, ar: { title: 'فني دعم الشبكات' },
      skills: [rq('Networking', 'E', I), rq('Problem Solving', 'E', I), rq('Cybersecurity', 'D', B), rq('Safety (HSE)', 'D', B), rq('English', 'D', B)] }
  ]
};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SB.data;
