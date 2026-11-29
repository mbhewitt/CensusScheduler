import {
  BarChart as BarChartIcon,
  CalendarMonth as CalendarMonthIcon,
  Campaign as CampaignIcon,
  ConfirmationNumber as ConfirmationNumberIcon,
  EventNote as EventNoteIcon,
  Group as GroupIcon,
  Groups3 as Groups3Icon,
  Help as HelpIcon,
  Home as HomeIcon,
  Inventory2 as Inventory2Icon,
  Print as PrintIcon,
  QrCode2 as QrCode2Icon,
  QuestionAnswer as QuestionAnswerIcon,
  School as SchoolIcon,
  Settings as SettingsIcon,
  TabletAndroid as TabletAndroidIcon,
  VerifiedUser as VerifiedUserIcon,
  ViewList as ViewListIcon,
  WorkHistory as WorkHistoryIcon,
} from "@mui/icons-material";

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
    icon: <VerifiedUserIcon />,
    label: "Roles",
    path: "/roles",
  },
  {
    icon: <SettingsIcon />,
    label: "Settings",
    path: "/settings",
  },
];
export const pageListSuperAdmin = [
  {
    // signed-in Home is the checklist; this shows the signed-out Home so its
    // copy can be edited (#795)
    icon: <HomeIcon />,
    label: "Public Home page",
    path: "/home",
  },
  {
    icon: <CalendarMonthIcon />,
    label: "Dates",
    path: "/dates",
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
        icon: <CampaignIcon />,
        label: "Notices",
        path: "/shifts/notices",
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
