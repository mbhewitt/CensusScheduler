"use client";

import { Print as PrintIcon } from "@mui/icons-material";
import { Box, Button, Container, Paper, Typography } from "@mui/material";

import { EditableContent } from "@/components/content/EditableContent";
import { PrintStyles } from "@/components/general/PrintStyles";
import { ShareQr } from "@/components/general/ShareQr";
import { Hero } from "@/components/layout/Hero";

// A flyer to put up at camp (#642, folded into #641): the share code and a few
// words, editable in place.
export const Share = () => (
  <>
    <PrintStyles />
    <Box sx={{ displayPrint: "none" }}>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Share Census"
      />
    </Box>
    <Container component="main" maxWidth="sm" sx={{ mb: 6 }}>
      <Box sx={{ displayPrint: "none", mb: 2 }}>
        <Typography sx={{ mb: 1 }}>
          Print this flyer and put it up at your camp.
        </Typography>
        <Button
          onClick={() => window.print()}
          startIcon={<PrintIcon />}
          variant="contained"
        >
          Print flyer
        </Button>
      </Box>
      <Paper
        sx={{
          p: 4,
          textAlign: "center",
          "& h2": { typography: "h3" },
          "& p": { typography: "h6" },
          // editors' buttons stay off the paper
          "@media print": {
            boxShadow: "none",
            p: 0,
            "& button": { display: "none" },
          },
        }}
      >
        <EditableContent
          fallbackHtml="<h2>Black Rock City Census</h2>"
          slug="share.flyer.headline"
        />
        <EditableContent
          fallbackHtml="<p>Black Rock City (BRC) Census is a research project, run by volunteers since 2002, to learn about the people who make up Black Rock City.</p><p>Scan the code to find out more and to volunteer.</p>"
          slug="share.flyer.body"
        />
        <ShareQr size={360} />
      </Paper>
    </Container>
  </>
);
