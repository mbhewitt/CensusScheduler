import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Account",
  purpose:
    "Your details, your shifts and your passcode. Admins also open it for other volunteers.",
  who: "You, for your own account. Admins, for anyone's.",
  how: {
    Profile:
      "Your playa name, default world name, email and location. They come from your Burner Profile.",
    "My Shifts":
      "The shifts you are signed up for. Add shift takes you to the Shifts page. The ⋯ menu on a shift has View volunteers and Remove shift.",
    "Update passcode":
      "Sets the 4-digit passcode you use on the Census Lab tablets.",
    Admin: "Admins only: the person's roles and the notes about them.",
  },
});
