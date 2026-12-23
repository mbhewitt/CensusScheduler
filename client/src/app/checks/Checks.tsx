"use client";

import { Container } from "@mui/material";
import useSWR from "swr";

import { CspShortfalls } from "@/app/checks/CspShortfalls";
import { SignupProblems } from "@/app/checks/SignupProblems";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type { ISignupProblem } from "lib/checksDb";
import type { CspStanding } from "lib/cspDb";
import { fetcherGet } from "@/utils/fetcher";

export const Checks = () => {
  const { data, error, mutate } = useSWR<{
    problems: ISignupProblem[];
    short: CspStanding[];
  }>("/api/checks", fetcherGet);

  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Sign-up checks"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <CspShortfalls people={data.short} />
        <SignupProblems onSaved={() => mutate()} problems={data.problems} />
      </Container>
    </>
  );
};
