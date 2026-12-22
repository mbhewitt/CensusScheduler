import { OpenInNew as OpenInNewIcon } from "@mui/icons-material";
import { Box, Button, Typography } from "@mui/material";

// Audio is bundled, so it plays on the offline tablets.
export const AudioClip = ({ src, title }: { src: string; title: string }) => (
  <Box sx={{ my: 1.5 }}>
    <Typography component="p" variant="caption">
      {title}
    </Typography>
    <Box
      aria-label={title}
      component="audio"
      controls
      preload="none"
      src={src}
      sx={{ width: "100%" }}
    />
  </Box>
);

// A link and poster, never an embedded player: nothing loads from YouTube
// until someone asks, and the Lab tablets have no internet.
export const VideoLink = ({
  poster,
  title,
  url,
}: {
  poster?: string;
  title: string;
  url: string;
}) => (
  <Box sx={{ my: 2 }}>
    {poster && (
      <Box
        alt=""
        component="img"
        loading="lazy"
        src={poster}
        sx={{
          display: "block",
          width: "100%",
          maxWidth: 560,
          height: "auto",
          borderRadius: 1,
          mb: 1,
        }}
      />
    )}
    <Button
      href={url}
      rel="noopener noreferrer"
      startIcon={<OpenInNewIcon />}
      sx={{ textTransform: "none" }}
      target="_blank"
      variant="outlined"
    >
      Watch video: {title}
    </Button>
    <Typography color="text.secondary" component="p" variant="caption">
      Needs internet: this video is on YouTube and will not play at the Census
      Lab.
    </Typography>
  </Box>
);
