"use client";

import { CssBaseline } from "@mui/material";
import {
  createTheme,
  darken,
  styled,
  ThemeProvider,
} from "@mui/material/styles";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import localFont from "next/font/local";
import { SnackbarProvider } from "notistack";

import { PwaSetup } from "@/components/general/PwaSetup";
import { ScrollToTop } from "@/components/general/ScrollToTop";
import SnackbarButtonClose from "@/components/general/SnackbarButtonClose";
import { Layout } from "@/components/layout/Layout";
import { Telemetry } from "@/components/telemetry/Telemetry";
import { COLOR_BURNING_MAN_BROWN, COLOR_CENSUS_PINK } from "@/constants";
import { DeveloperModeProvider } from "@/state/developer-mode/context";
import { SessionProvider } from "@/state/session/context";

const rockwellFont = localFont({
  display: "swap",
  src: "./fonts/rockwell-regular.ttf",
});
// Keyboard focus (WCAG 2.4.7): a dark ring with a white halo, so it shows on
// white, beige, pink and the dark header and footer alike. Text fields keep
// their own focus border.
const FOCUS_RING = {
  outline: "3px solid #2f2f2f !important",
  outlineOffset: "0px",
  boxShadow: "0 0 0 6px #fff !important",
};
const theme = createTheme({
  components: {
    // MUI's accordion headings are h3 by default, which skips a level under the
    // page's h1
    MuiAccordion: {
      defaultProps: {
        slotProps: {
          heading: { component: "h2" },
          // no landmark per panel: they were nameless and all alike
          region: { role: "group" },
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          alignItems: "center",
        },
      },
    },
    MuiBreadcrumbs: {
      styleOverrides: {
        root: {
          "li:last-child": {
            p: {
              color: COLOR_CENSUS_PINK,
            },
          },
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          textTransform: "none",
        },
        contained: ({ theme }) => ({
          background: theme.palette.secondary.main,
          "&:hover": {
            background: darken(theme.palette.secondary.main, 0.3),
          },
        }),
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          boxShadow: "none",
        },
      },
    },
    MuiCardContent: {
      styleOverrides: {
        root: ({ theme }) => ({
          "&:last-child": { paddingBottom: theme.spacing(2) },
          "> *:not(:last-child)": {
            marginBottom: theme.spacing(2),
          },
          // reports start
          a: {
            span: { color: COLOR_CENSUS_PINK, textDecoration: "underline" },
          },
          // reports end
        }),
      },
    },
    MuiContainer: {
      styleOverrides: {
        root: ({ theme }) => ({
          flex: 1,
          "> *:not(:last-child)": {
            marginBottom: theme.spacing(3),
          },
        }),
      },
    },
    // names for spinners and bars that don't give their own
    MuiCircularProgress: { defaultProps: { "aria-label": "Loading" } },
    MuiLinearProgress: { defaultProps: { "aria-label": "Progress" } },
    MuiCssBaseline: {
      styleOverrides: {
        "*": { boxSizing: "border-box" },
        "html a:focus-visible, html button:focus-visible, html summary:focus-visible, html [tabindex='0']:focus-visible, html .Mui-focusVisible":
          FOCUS_RING,
        // drawer, menu, tab and card rows sit in boxes that clip an outer ring
        "html .MuiListItemButton-root.Mui-focusVisible, html .MuiMenuItem-root.Mui-focusVisible, html .MuiTab-root.Mui-focusVisible, html .MuiAccordionSummary-root.Mui-focusVisible, html .MuiCardActionArea-root.Mui-focusVisible":
          {
            outlineOffset: "-3px",
            boxShadow: "inset 0 0 0 6px #fff !important",
          },
        // Reduced motion (WCAG 2.3.3): one rule for the whole app, games
        // included. Progress spinners and bars keep moving: they are status.
        "@media (prefers-reduced-motion: reduce)": {
          "*:not([class*='MuiCircularProgress'], [class*='MuiLinearProgress']), *::before, *::after":
            {
              animationDuration: "0.01ms !important",
              animationIterationCount: "1 !important",
              scrollBehavior: "auto !important",
              transitionDuration: "0.01ms !important",
            },
        },
        html: {
          backgroundImage: "linear-gradient(#f7f2eb 0%, #bc9958 100%)",
        },
        body: {
          background: "url('/general/bg-the-man.png') no-repeat center 318px",
          backgroundSize: "110%",
          display: "flex",
          flexDirection: "column",
          minHeight: "100vh",
          paddingTop: "64px",
        },
        a: {
          color: "inherit",
          textDecoration: "none",
          // cards and buttons that are links are not text links
          "&:not(.MuiButtonBase-root) p": {
            textDecoration: "underline",
          },
        },
        p: {
          a: {
            color: COLOR_CENSUS_PINK,
            textDecoration: "underline",
          },
        },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: ({ theme }) => ({
          justifyContent: "flex-end",
          padding: `${theme.spacing(2)} 0 0`,
        }),
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        root: ({ theme }) => ({
          ul: {
            display: "inline-block",
            li: {
              a: {
                color: COLOR_CENSUS_PINK,
                textDecoration: "underline",
                span: {
                  color: COLOR_CENSUS_PINK,
                },
              },
            },
          },
          padding: `0 ${theme.spacing(2)} ${theme.spacing(2)} ${theme.spacing(
            2
          )}`,
        }),
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: ({ theme }) => ({ padding: theme.spacing(2) }),
      },
    },
    MuiDrawer: {
      styleOverrides: {
        root: {
          a: {
            width: "100%",
          },
        },
      },
    },
    MuiInputBase: {
      styleOverrides: {
        input: {
          overflow: "hidden",
          textOverflow: "ellipsis",
        },
      },
    },
    // one link style (UX-52): the same pink underline as links in paragraphs
    MuiLink: {
      defaultProps: { color: "secondary" },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          "&.Mui-selected": {
            ".MuiListItemIcon-root": {
              color: COLOR_CENSUS_PINK,
            },
            ".MuiTypography-root": {
              color: COLOR_CENSUS_PINK,
            },
          },
        },
      },
    },
    MuiListItemIcon: {
      styleOverrides: {
        root: ({ theme }) => ({
          minWidth: "auto",
          paddingRight: theme.spacing(2),
        }),
      },
    },
    MuiTypography: {
      defaultProps: {
        // MUI renders these as h5/h6, which skips heading levels
        variantMapping: {
          h5: "h2",
          h6: "h2",
          subtitle1: "p",
          subtitle2: "p",
        },
      },
      styleOverrides: {
        root: ({ theme }) => ({
          color: theme.palette.primary.main,
        }),
      },
    },
  },
  palette: {
    // MUI's defaults put white chip text under 4.5:1
    info: { main: "#0277bd" },
    warning: { main: "#b45309" },
    primary: {
      main: COLOR_BURNING_MAN_BROWN,
    },
    secondary: {
      main: COLOR_CENSUS_PINK,
    },
  },
  typography: {
    h1: { fontFamily: rockwellFont.style.fontFamily },
    h2: { fontFamily: rockwellFont.style.fontFamily },
    h3: { fontFamily: rockwellFont.style.fontFamily },
    h4: { fontFamily: rockwellFont.style.fontFamily },
    h5: { fontFamily: rockwellFont.style.fontFamily },
    h6: { fontFamily: rockwellFont.style.fontFamily },
  },
});
const StyledSnackbarProvider = styled(SnackbarProvider)`
  &.SnackbarContent-root {
    flex-wrap: nowrap;
  }
`;
const SnackbarAction = (snackbarKey: number | string) => (
  <SnackbarButtonClose snackbarKey={snackbarKey} />
);
const RootLayout = ({ children }: { children: React.ReactNode }) => {
  // render
  // ------------------------------------------------------------
  return (
    <html lang="en">
      <body>
        <PwaSetup />
        <ScrollToTop />
        <Telemetry />
        <AppRouterCacheProvider>
          <ThemeProvider theme={theme}>
            <CssBaseline />
            <DeveloperModeProvider>
              <SessionProvider>
                <StyledSnackbarProvider action={SnackbarAction}>
                  <Layout>{children}</Layout>
                </StyledSnackbarProvider>
              </SessionProvider>
            </DeveloperModeProvider>
          </ThemeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
};

export default RootLayout;
