// What a failed sign-in means and what to do next, in plain words (UX-24).
// The codes come from /api/auth/okta/callback and /auth/complete.
const UNFINISHED =
  "The sign-in didn't finish. This can happen if the page sat open for a while, or if it was started in another tab or browser. Try again from this page.";

const MESSAGES: Record<string, string> = {
  access_denied:
    "The sign-in was cancelled or refused. Try again, and allow Census when your Burner Profile asks.",
  account_error:
    "We couldn't load your Census account. Try again, and tell us if it keeps happening.",
  invalid_data: UNFINISHED,
  invalid_state: UNFINISHED,
  missing_data: UNFINISHED,
  missing_params: UNFINISHED,
  missing_state: UNFINISHED,
  no_email:
    "Your Burner Profile didn't share an email address with Census. Check the email on your profile, then try again.",
  please_contact_Census: "This account can't sign in. Please contact Census.",
  state_mismatch: UNFINISHED,
};

const FALLBACK = "Something went wrong while signing you in. Please try again.";

export const signInError = (error: string) => {
  // only a bare code is echoed back: the rest of the URL is anyone's to write
  const code = /^[A-Za-z_]+(?=$|:)/.exec(error)?.[0] ?? "";
  // Okta sends its own sentence for a refusal
  const key = /denied/i.test(error) ? "access_denied" : code;
  return { code, message: MESSAGES[key] ?? FALLBACK };
};
