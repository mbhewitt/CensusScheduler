"use client";

import { Alert, AlertTitle, Button, Stack } from "@mui/material";
import Link from "next/link";
import { usePathname } from "next/navigation";

// The one "you may not see this" state (UX-20): a refused permission is not a
// fault, so say so, say who can help and offer a way on. 401 = the session
// ended; 403 (the default) = signed in without the permission.
export const NoAccess = ({ status = 403 }: { status?: number }) => {
  const pathname = usePathname();
  const signedOut = status === 401;

  return (
    <Stack alignItems="flex-start" spacing={2} sx={{ my: 4, width: "100%" }}>
      <Alert severity="info" sx={{ alignItems: "flex-start", width: "100%" }}>
        <AlertTitle component="h2">
          {signedOut
            ? "Your sign-in has ended"
            : "You don't have permission to view this page"}
        </AlertTitle>
        {signedOut
          ? "Sign in again to carry on."
          : "Nothing is broken. This page is limited to certain Census roles. If your role needs it, ask your Volunteer Coordinator or a Census admin, or send us a message."}
      </Alert>
      <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap">
        {signedOut ? (
          <Button
            component={Link}
            href={`/sign-in?returnTo=${encodeURIComponent(pathname ?? "/")}`}
            variant="contained"
          >
            Sign in
          </Button>
        ) : (
          <>
            <Button component={Link} href="/" variant="contained">
              Go to Home
            </Button>
            <Button component={Link} href="/contact" variant="outlined">
              Contact Census
            </Button>
          </>
        )}
      </Stack>
    </Stack>
  );
};
