import {
  Assignment as AssignmentIcon,
  BarChart as BarChartIcon,
  CalendarMonth as CalendarMonthIcon,
  EventAvailable as EventAvailableIcon,
  ConfirmationNumber as ConfirmationNumberIcon,
  EditNote as EditNoteIcon,
  Email as EmailIcon,
  EventNote as EventNoteIcon,
  Keyboard as KeyboardIcon,
  Group as GroupIcon,
  Groups3 as Groups3Icon,
  Help as HelpIcon,
  Home as HomeIcon,
  Inventory2 as Inventory2Icon,
  LockReset as LockResetIcon,
  AdminPanelSettings as AdminPanelSettingsIcon,
  Notes as NotesIcon,
  AssignmentInd as AssignmentIndIcon,
  PersonSearch as PersonSearchIcon,
  PhotoLibrary as PhotoLibraryIcon,
  Print as PrintIcon,
  QrCode2 as QrCode2Icon,
  QuestionAnswer as QuestionAnswerIcon,
  ReceiptLong as ReceiptLongIcon,
  School as SchoolIcon,
  Settings as SettingsIcon,
  TabletAndroid as TabletAndroidIcon,
  VerifiedUser as VerifiedUserIcon,
  ViewList as ViewListIcon,
  WorkHistory as WorkHistoryIcon,
} from "@mui/icons-material";

// UX-21: for coordinators who may see reviews but are not Admins (Admins have
// Volunteers)
export const pageFindPerson = {
  icon: <PersonSearchIcon />,
  label: "Find a person",
  path: "/find-person",
};
export const pageListDefault = [
  {
    icon: <HomeIcon />,
    label: "Home",
    path: "/",
  },
  {
    icon: <WorkHistoryIcon />,
    label: "Shifts",
    path: "/shifts",
  },
  {
    icon: <SchoolIcon />,
    label: "Training",
    path: "/training",
  },
  {
    // invitees + drivers answer, FormEditors/admins schedule (#760)
    icon: <AssignmentIndIcon />,
    label: "Lead shifts",
    path: "/lead-shifts",
  },
  {
    // signed-in, off-playa only (#762)
    icon: <PhotoLibraryIcon />,
    label: "Photos",
    path: "/photos",
  },
  {
    icon: <BarChartIcon />,
    label: "Reports",
    path: "/reports",
  },
  {
    icon: <HelpIcon />,
    label: "Help",
    path: "/help",
  },
  {
    icon: <QuestionAnswerIcon />,
    label: "Contact",
    path: "/contact",
  },
];
export const pageListAdmin = [
  {
    icon: <Groups3Icon />,
    label: "Volunteers",
    path: "/volunteers",
  },
  {
    // yearly forms: preview, answers; editors also edit (#844)
    icon: <AssignmentIcon />,
    label: "Forms",
    path: "/forms",
  },
  {
    icon: <VerifiedUserIcon />,
    label: "Roles",
    path: "/roles",
  },
  {
    // setup edits waiting for a FormEditor to publish them (#907)
    icon: <EditNoteIcon />,
    label: "Drafts",
    path: "/drafts",
  },
  {
    // #940 R9: every form's results and the lead schedule, one page
    icon: <BarChartIcon />,
    label: "Results",
    path: "/results",
  },
  {
    // #940 R2: look someone up and reset their passcode
    icon: <LockResetIcon />,
    label: "Reset passcode",
    path: "/passcode-reset",
  },
  {
    // the signed-out Home, so its copy can be edited (#795); admins see it,
    // SuperAdmins + ContentEditors edit it
    icon: <HomeIcon />,
    label: "Public Home page",
    path: "/home",
  },
  {
    // email text (#795), edited by SuperAdmins + ContentEditors
    icon: <EmailIcon />,
    label: "Emails",
    path: "/emails",
  },
  {
    // shared links + printed checklists (#795)
    icon: <NotesIcon />,
    label: "Shared text",
    path: "/shared-text",
  },
  {
    // yearly text: owners, due dates, release (#850)
    icon: <EventNoteIcon />,
    label: "Content calendar",
    path: "/content-calendar",
  },
  {
    // survey keying on lab laptops; review and export (#734)
    icon: <KeyboardIcon />,
    label: "Data entry",
    path: "/data-entry",
  },
  {
    icon: <SettingsIcon />,
    label: "Settings",
    path: "/settings",
  },
];
export const pageListSuperAdmin = [
  {
    icon: <CalendarMonthIcon />,
    label: "Dates",
    path: "/dates",
  },
  {
    // shift + form open/close windows (#869)
    icon: <EventAvailableIcon />,
    label: "Publishing",
    path: "/publishing",
  },
  {
    // #940 R12: who may do what
    icon: <AdminPanelSettingsIcon />,
    label: "Permissions",
    path: "/permissions",
  },
  {
    // access log + browser telemetry (roadmap item 9)
    icon: <ReceiptLongIcon />,
    label: "Logs",
    path: "/logs",
  },
  {
    icon: <ConfirmationNumberIcon />,
    label: "SAPs",
    path: "/saps",
  },
  {
    // opens the separate Census planning app, already signed in
    icon: <Inventory2Icon />,
    label: "Planning",
    path: "/planning",
  },
  {
    // label + shift-roster PDF downloads live on this page
    icon: <PrintIcon />,
    label: "Printing",
    path: "/printing",
  },
  {
    icon: <QrCode2Icon />,
    label: "QR Codes",
    path: "/qr-codes",
  },
  {
    icon: <TabletAndroidIcon />,
    label: "Provision Tablet",
    path: "/provision-tablet",
  },
  {
    icon: <WorkHistoryIcon />,
    label: "Shifts",
    path: "",
    children: [
      {
        icon: <ViewListIcon />,
        label: "Categories",
        path: "/shifts/categories",
      },
      {
        icon: <GroupIcon />,
        label: "Positions",
        path: "/shifts/positions",
      },
      {
        icon: <EventNoteIcon />,
        label: "Types",
        path: "/shifts/types",
      },
    ],
  },
];
