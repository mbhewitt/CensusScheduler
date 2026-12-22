"use client";

import { Home as HomeIcon } from "@mui/icons-material";
import { Button, Container, Typography } from "@mui/material";
import Link from "next/link";

// UX-54: a way back from an address that doesn't exist
const NotFound = () => {
  // render
  // ------------------------------------------------------------
  return (
    <Container component="main" sx={{ py: 6, textAlign: "center" }}>
      <Typography component="h1" sx={{ mb: 2 }} variant="h4">
        Page not found
      </Typography>
      <Typography sx={{ mb: 3 }}>
        There&apos;s nothing at this address. The link may be old or mistyped.
      </Typography>
      <Button
        component={Link}
        href="/"
        startIcon={<HomeIcon />}
        variant="contained"
      >
        Go to Census home
      </Button>
    </Container>
  );
};

export default NotFound;
