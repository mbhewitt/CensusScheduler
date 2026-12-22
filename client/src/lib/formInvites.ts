import { FORM_INVITE, type IEmailScope, runEmailRule } from "@/lib/emailRules";

// #844: "you're invited to fill in X", once per person per form. Called after a
// form is saved and after a role is granted, so whichever happens last sends
// it. Who is due is declared in lib/emailRules.
export const sendFormInvites = async (scope: IEmailScope) => {
  try {
    await runEmailRule(FORM_INVITE, { scope });
  } catch (err) {
    // never fail the save / role grant over an email
    console.error("[forms] invite emails failed", err);
  }
};
