import type { ApplicationStatus, Language, NavSection } from '../types';

export interface Translations {
  appTitle: string;
  appSubtitle: string;
  divisionTitle: string;
  signInTitle: string;
  signInSubtitle: string;
  signInButton: string;
  inactiveAccountTitle: string;
  inactiveAccountDesc: string;
  nav: Record<NavSection, string>;
  logout: string;
  helpGuide: string;
  roleAdmin: string;
  roleOfficer: string;
  common: {
    save: string;
    update: string;
    delete: string;
    clear: string;
    cancel: string;
    confirm: string;
    viewDetails: string;
    edit: string;
    search: string;
    filter: string;
    resetFilters: string;
    downloadPdf: string;
    printReport: string;
    exportExcel: string;
    importExcel: string;
    addNew: string;
    actions: string;
    loading: string;
    noRecords: string;
    days: string;
    longPending: string;
    total: string;
    previous: string;
    next: string;
    close: string;
    yes: string;
    no: string;
  };
  dashboard: {
    title: string;
    subtitle: string;
    totalBeneficiaries: string;
    totalApplications: string;
    pendingApplications: string;
    approvedApplications: string;
    equipmentReceived: string;
    equipmentIssued: string;
    equipmentNotYetIssued: string;
    charts: {
      byDivision: string;
      equipmentDist: string;
      monthlyApps: string;
      monthlyDist: string;
      statusOverview: string;
    };
    longPendingTitle: string;
    longPendingEmpty: string;
  };
  fields: {
    sNo: string;
    applicantName: string;
    gnDivision: string;
    equipmentName: string;
    appliedDate: string;
    tpNo: string;
    receivedDate: string;
    issuedDate: string;
    signature: string;
    status: string;
    nicNo: string;
    address: string;
    disabilityCategory: string;
    remarks: string;
    approvalDate: string;
    orderDate: string;
    daysPending: string;
    quantity: string;
    availableStock: string;
    totalReceived: string;
    totalIssued: string;
  };
  statuses: Record<ApplicationStatus, string>;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    appTitle: 'Disability Assistive Equipment Management System',
    appSubtitle: 'Social Services Division · Divisional Secretariat',
    divisionTitle: 'Social Services Division',
    signInTitle: 'Divisional Secretariat — Social Services Division',
    signInSubtitle:
      'Sign in with your authorized staff Google account to manage beneficiary applications, assistive equipment inventory, distribution registers, and official PDF reports.',
    signInButton: 'Sign in with Google',
    inactiveAccountTitle: 'Account Pending Administrator Activation',
    inactiveAccountDesc:
      'Your staff account has been deactivated or awaits authorization. Please contact your Divisional Secretariat System Administrator.',
    nav: {
      dashboard: 'Dashboard',
      registration: 'Beneficiary Registration',
      records: 'All Records',
      tracking: 'Application Tracking',
      pending: 'Pending Applications',
      equipment: 'Equipment Management',
      received: 'Equipment Received',
      issued: 'Equipment Issued',
      returned: 'Equipment Returned',
      divisions: 'GN Division Management',
      search: 'Advanced Search',
      reports: 'PDF Reports',
      excel: 'Excel Export',
      backup: 'Backup & Restore',
      users: 'User Management',
      settings: 'Settings',
    },
    logout: 'Logout',
    helpGuide: 'User Guide',
    roleAdmin: 'Administrator',
    roleOfficer: 'Officer',
    common: {
      save: 'Save',
      update: 'Update',
      delete: 'Delete',
      clear: 'Clear',
      cancel: 'Cancel',
      confirm: 'Confirm',
      viewDetails: 'View Details',
      edit: 'Edit',
      search: 'Search',
      filter: 'Filter',
      resetFilters: 'Reset Filters',
      downloadPdf: 'Download PDF',
      printReport: 'Print',
      exportExcel: 'Export Excel',
      importExcel: 'Import Excel',
      addNew: 'Add New',
      actions: 'Actions',
      loading: 'Loading records...',
      noRecords: 'No matching records found.',
      days: 'days',
      longPending: 'Long Pending',
      total: 'Total',
      previous: 'Previous',
      next: 'Next',
      close: 'Close',
      yes: 'Yes',
      no: 'No',
    },
    dashboard: {
      title: 'Social Services Equipment Overview',
      subtitle: 'Live register metrics, stock availability, and distribution analytics',
      totalBeneficiaries: 'Total Registered Beneficiaries',
      totalApplications: 'Total Equipment Applications',
      pendingApplications: 'Pending Applications',
      approvedApplications: 'Approved Applications',
      equipmentReceived: 'Equipment Received',
      equipmentIssued: 'Equipment Issued',
      equipmentNotYetIssued: 'Equipment Not Yet Issued',
      charts: {
        byDivision: 'Applications by GN Division',
        equipmentDist: 'Equipment Types Distribution',
        monthlyApps: 'Monthly Applications',
        monthlyDist: 'Monthly Equipment Distribution',
        statusOverview: 'Application Status Overview',
      },
      longPendingTitle: 'Long-Pending Applications Requiring Attention',
      longPendingEmpty: 'No applications exceed the long-pending threshold.',
    },
    fields: {
      sNo: 'S.No',
      applicantName: 'Applicant Name',
      gnDivision: 'GN Division',
      equipmentName: 'Equipment Name',
      appliedDate: 'Applied Date',
      tpNo: 'TP No',
      receivedDate: 'Received Date',
      issuedDate: 'Issued Date',
      signature: 'Signature',
      status: 'Application Status',
      nicNo: 'NIC Number',
      address: 'Address',
      disabilityCategory: 'Disability Category',
      remarks: 'Remarks',
      approvalDate: 'Approval Date',
      orderDate: 'Equipment Order Date',
      daysPending: 'Days Pending',
      quantity: 'Quantity',
      availableStock: 'Available Stock',
      totalReceived: 'Total Received',
      totalIssued: 'Total Issued',
    },
    statuses: {
      Applied: 'Applied',
      'Under Review': 'Under Review',
      Approved: 'Approved',
      Rejected: 'Rejected',
      'Equipment Ordered': 'Equipment Ordered',
      'Equipment Received': 'Equipment Received',
      'Equipment Issued': 'Equipment Issued',
    },
  },
  ta: {
    appTitle: 'மாற்றுத்திறனாளிகளுக்கான உபகரண முகாமைத்துவ முறைமை',
    appSubtitle: 'சமூக சேவைகள் பிரிவு · பிரதேச செயலகம்',
    divisionTitle: 'சமூக சேவைகள் பிரிவு',
    signInTitle: 'பிரதேச செயலகம் — சமூக சேவைகள் பிரிவு',
    signInSubtitle:
      'பயனாளிகளின் விண்ணப்பங்கள், உதவி உபகரண கையிருப்பு, விநியோக பதிவுகள் மற்றும் உத்தியோகபூர்வ PDF அறிக்கைகளை நிர்வகிக்க உங்கள் Google கணக்கு மூலம் உள்நுழையவும்.',
    signInButton: 'Google மூலம் உள்நுழையவும்',
    inactiveAccountTitle: 'கணக்கு நிர்வாகியின் அனுமதிக்காக காத்திருக்கிறது',
    inactiveAccountDesc:
      'உங்கள் உத்தியோகத்தர் கணக்கு இடைநிறுத்தப்பட்டுள்ளது. பிரதேச செயலக முறைமை நிர்வாகியைத் தொடர்பு கொள்ளவும்.',
    nav: {
      dashboard: 'முகப்புப் பலகை',
      registration: 'பயனாளி பதிவு',
      records: 'அனைத்துப் பதிவுகளும்',
      tracking: 'விண்ணப்பக் கண்காணிப்பு',
      pending: 'நிலுவை விண்ணப்பங்கள்',
      equipment: 'உபகரண முகாமைத்துவம்',
      received: 'பெறப்பட்ட உபகரணங்கள்',
      issued: 'வழங்கப்பட்ட உபகரணங்கள்',
      returned: 'மீள ஒப்படைக்கப்பட்டவை',
      divisions: 'கிராம சேவகர் பிரிவுகள்',
      search: 'மேம்பட்ட தேடல்',
      reports: 'PDF அறிக்கைகள்',
      excel: 'Excel ஏற்றுமதி',
      backup: 'காப்பு & மீட்டமைப்பு',
      users: 'பயனர் முகாமைத்துவம்',
      settings: 'அமைப்புகள்',
    },
    logout: 'வெளியேறு',
    helpGuide: 'பயனர் வழிகாட்டி',
    roleAdmin: 'நிர்வாகி',
    roleOfficer: 'உத்தியோகத்தர்',
    common: {
      save: 'சேமி',
      update: 'புதுப்பி',
      delete: 'நீக்கு',
      clear: 'அழி',
      cancel: 'ரத்து செய்',
      confirm: 'உறுதிப்படுத்து',
      viewDetails: 'விவரங்களைப் பார்',
      edit: 'திருத்து',
      search: 'தேடு',
      filter: 'வடிகட்டு',
      resetFilters: 'வடிகட்டியை மீட்டமை',
      downloadPdf: 'PDF பதிவிறக்கு',
      printReport: 'அச்சிடு',
      exportExcel: 'Excel ஏற்றுமதி',
      importExcel: 'Excel இறக்குமதி',
      addNew: 'புதிதாக சேர்',
      actions: 'செயல்கள்',
      loading: 'பதிவுகள் ஏற்றப்படுகின்றன...',
      noRecords: 'பொருத்தமான பதிவுகள் எதுவும் இல்லை.',
      days: 'நாட்கள்',
      longPending: 'நீண்ட நிலுவை',
      total: 'மொத்தம்',
      previous: 'முந்தைய',
      next: 'அடுத்த',
      close: 'மூடு',
      yes: 'ஆம்',
      no: 'இல்லை',
    },
    dashboard: {
      title: 'சமூக சேவைகள் உபகரணப் பார்வை',
      subtitle: 'நிகழ்நேர பதிவுப் புள்ளிவிவரங்கள், கையிருப்பு மற்றும் விநியோக பகுப்பாய்வு',
      totalBeneficiaries: 'மொத்த பதிவு செய்யப்பட்ட பயனாளிகள்',
      totalApplications: 'மொத்த உபகரண விண்ணப்பங்கள்',
      pendingApplications: 'நிலுவை விண்ணப்பங்கள்',
      approvedApplications: 'அங்கீகரிக்கப்பட்ட விண்ணப்பங்கள்',
      equipmentReceived: 'பெறப்பட்ட உபகரணங்கள்',
      equipmentIssued: 'வழங்கப்பட்ட உபகரணங்கள்',
      equipmentNotYetIssued: 'இன்னும் வழங்கப்படாத உபகரணங்கள்',
      charts: {
        byDivision: 'கிராம சேவகர் பிரிவு வாரியான விண்ணப்பங்கள்',
        equipmentDist: 'உபகரண வகை விநியோகம்',
        monthlyApps: 'மாதாந்த விண்ணப்பங்கள்',
        monthlyDist: 'மாதாந்த உபகரண விநியோகம்',
        statusOverview: 'விண்ணப்ப நிலை விவரம்',
      },
      longPendingTitle: 'கவனம் தேவைப்படும் நீண்ட நிலுவை விண்ணப்பங்கள்',
      longPendingEmpty: 'நீண்ட நிலுவை எல்லையைத் தாண்டிய விண்ணப்பங்கள் இல்லை.',
    },
    fields: {
      sNo: 'தொடர் இல.',
      applicantName: 'விண்ணப்பதாரர் பெயர்',
      gnDivision: 'கிராம சேவகர் பிரிவு',
      equipmentName: 'உபகரணத்தின் பெயர்',
      appliedDate: 'விண்ணப்பித்த திகதி',
      tpNo: 'தொலைபேசி இல.',
      receivedDate: 'பெற்ற திகதி',
      issuedDate: 'வழங்கிய திகதி',
      signature: 'கையொப்பம்',
      status: 'விண்ணப்ப நிலை',
      nicNo: 'தேசிய அடையாள அட்டை இல.',
      address: 'முகவரி',
      disabilityCategory: 'மாற்றுத்திறன் வகை',
      remarks: 'குறிப்புகள்',
      approvalDate: 'அங்கீகார திகதி',
      orderDate: 'உபகரண ஆணைத் திகதி',
      daysPending: 'நிலுவை நாட்கள்',
      quantity: 'எண்ணிக்கை',
      availableStock: 'கையிருப்பு',
      totalReceived: 'மொத்தம் பெற்றது',
      totalIssued: 'மொத்தம் வழங்கியது',
    },
    statuses: {
      Applied: 'விண்ணப்பிக்கப்பட்டது',
      'Under Review': 'பரிசீலனையில்',
      Approved: 'அங்கீகரிக்கப்பட்டது',
      Rejected: 'நிராகரிக்கப்பட்டது',
      'Equipment Ordered': 'உபகரணம் ஆணையிடப்பட்டது',
      'Equipment Received': 'உபகரணம் பெறப்பட்டது',
      'Equipment Issued': 'உபகரணம் வழங்கப்பட்டது',
    },
  },
};
