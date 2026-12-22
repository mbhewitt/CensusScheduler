import { Box, Container, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";

import { HelpButton } from "@/components/help/HelpButton";
import type { IHelpPage } from "@/components/help/helpContent";

interface IHeroProps {
  help?: IHelpPage;
  imageStyles: { [key: string]: string };
  text: string;
}

export const Hero = ({ help, imageStyles, text }: IHeroProps) => {
  // other hooks
  // ------------------------------------------------------------
  const theme = useTheme();

  // render
  // ------------------------------------------------------------
  return (
    <Box
      sx={{
        ...imageStyles,
        backgroundPosition: "center",
        // UX-33: a long title makes the banner taller instead of being cut off
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        minHeight: theme.spacing(30),
        mb: 3,
        position: "relative",
        // room for the help button when the title fills the banner
        pt: help ? 7 : 0,
        width: 1,
      }}
    >
      {help && (
        <HelpButton
          help={help}
          sx={{
            bgcolor: "rgba(47,47,47,0.6)",
            color: theme.palette.common.white,
            position: "absolute",
            right: 8,
            top: 8,
            // above the title bar, which covers it when the title wraps
            zIndex: 2,
            "&:hover": { bgcolor: "rgba(47,47,47,0.8)" },
          }}
        />
      )}
      <Box
        sx={{
          backgroundColor: "rgba(47,47,47,0.6)",
          position: "relative",
          width: 1,
          zIndex: 1,
        }}
      >
        <Container>
          <Typography
            component="h1"
            sx={{
              color: theme.palette.common.white,
              fontSize: { xs: "2.25rem", sm: "3.75rem" },
              overflowWrap: "anywhere",
              py: 1,
            }}
            variant="h2"
          >
            {text}
          </Typography>
        </Container>
      </Box>
    </Box>
  );
};
