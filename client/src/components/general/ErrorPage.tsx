import { Container } from "@mui/material";

import { ErrorAlert } from "@/components/general/ErrorAlert";
import { NoAccess } from "@/components/general/NoAccess";
import { Hero } from "@/components/layout/Hero";
import { refusedStatus } from "@/utils/fetcher";

// pass the fetch error: a 401/403 reads as "no access", not as a fault
export const ErrorPage = ({ error }: { error?: unknown }) => {
  const refused = refusedStatus(error);
  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/temple-burn.jpg)",
          backgroundSize: "cover",
        }}
        text={refused ? "No access" : "Error"}
      />
      <Container component="main">
        {refused ? <NoAccess status={refused} /> : <ErrorAlert />}
      </Container>
    </>
  );
};
