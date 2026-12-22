// Every page's help, by route, in the order the manual prints it (#440, #827).
// tests/unit/helpPages.test.ts fails when a page is missing here.
import { help as authCompleteHelp } from "@/app/auth/complete/help";
import { help as censusSurveyRemindersHelp } from "@/app/census-survey-reminders/help";
import { help as contactHelp } from "@/app/contact/help";
import { help as contentCalendarHelp } from "@/app/content-calendar/help";
import { help as dataEntryHelp } from "@/app/data-entry/help";
import { help as datesHelp } from "@/app/dates/help";
import { help as doodleHelp } from "@/app/doodle/help";
import { help as draftsHelp } from "@/app/drafts/help";
import { help as emailsHelp } from "@/app/emails/help";
import { help as formsFormIdAnswersHelp } from "@/app/forms/[formId]/answers/help";
import { help as formsFormIdEditHelp } from "@/app/forms/[formId]/edit/help";
import { help as formsFormIdHelp } from "@/app/forms/[formId]/help";
import { help as formsHelp } from "@/app/forms/help";
import { help as homePageHelp } from "@/app/help";
import { help as helpHelp } from "@/app/help/help";
import { help as homeHelp } from "@/app/home/help";
import { help as leadShiftsHelp } from "@/app/lead-shifts/help";
import { help as logsHelp } from "@/app/logs/help";
import { help as passcodeResetHelp } from "@/app/passcode-reset/help";
import { help as permissionsHelp } from "@/app/permissions/help";
import { help as photosHelp } from "@/app/photos/help";
import { help as printingHelp } from "@/app/printing/help";
import { help as provisionTabletHelp } from "@/app/provision-tablet/help";
import { help as provisionHelp } from "@/app/provision/help";
import { help as publishingHelp } from "@/app/publishing/help";
import { help as qrCodesHelp } from "@/app/qr-codes/help";
import { help as reportsHelp } from "@/app/reports/help";
import { help as resultsHelp } from "@/app/results/help";
import { help as rolesRoleIdVolunteersHelp } from "@/app/roles/[roleId]/volunteers/help";
import { help as rolesBehavioralStandardsShiftboardIdHelp } from "@/app/roles/behavioral-standards/[shiftboardId]/help";
import { help as rolesHelp } from "@/app/roles/help";
import { help as sapsHelp } from "@/app/saps/help";
import { help as settingsHelp } from "@/app/settings/help";
import { help as sharedTextHelp } from "@/app/shared-text/help";
import { help as shiftsTimeIdVolunteersHelp } from "@/app/shifts/[timeId]/volunteers/help";
import { help as shiftsCategoriesHelp } from "@/app/shifts/categories/help";
import { help as shiftsHelp } from "@/app/shifts/help";
import { help as shiftsPositionsCreateHelp } from "@/app/shifts/positions/create/help";
import { help as shiftsPositionsHelp } from "@/app/shifts/positions/help";
import { help as shiftsPositionsUpdatePositionIdHelp } from "@/app/shifts/positions/update/[positionId]/help";
import { help as shiftsTypesCreateHelp } from "@/app/shifts/types/create/help";
import { help as shiftsTypesHelp } from "@/app/shifts/types/help";
import { help as shiftsTypesUpdateTypeIdHelp } from "@/app/shifts/types/update/[typeId]/help";
import { help as signInHelp } from "@/app/sign-in/help";
import { help as trainingSlugHelp } from "@/app/training/[slug]/help";
import { help as trainingConfirmationCodeHelp } from "@/app/training/confirmation/[code]/help";
import { help as trainingHelp } from "@/app/training/help";
import { help as trainingSamplingGameHelp } from "@/app/training/sampling-game/help";
import { help as unsubscribeHelp } from "@/app/unsubscribe/help";
import { help as volunteersShiftboardIdAccountHelp } from "@/app/volunteers/[shiftboardId]/account/help";
import { help as volunteersShiftboardIdInfoHelp } from "@/app/volunteers/[shiftboardId]/info/help";
import { help as volunteersShiftboardIdScheduleHelp } from "@/app/volunteers/[shiftboardId]/schedule/help";
import { help as volunteersAccountCreateHelp } from "@/app/volunteers/account/create/help";
import { help as volunteersHelp } from "@/app/volunteers/help";
import type { IRouteHelp } from "@/components/help/pageHelp";

export const PAGE_HELP: Record<string, IRouteHelp> = {
  "/": homePageHelp,
  "/sign-in": signInHelp,
  "/auth/complete": authCompleteHelp,
  "/volunteers/account/create": volunteersAccountCreateHelp,
  "/volunteers/[shiftboardId]/info": volunteersShiftboardIdInfoHelp,
  "/volunteers/[shiftboardId]/account": volunteersShiftboardIdAccountHelp,
  "/volunteers/[shiftboardId]/schedule": volunteersShiftboardIdScheduleHelp,
  "/shifts": shiftsHelp,
  "/shifts/[timeId]/volunteers": shiftsTimeIdVolunteersHelp,
  "/training": trainingHelp,
  "/training/[slug]": trainingSlugHelp,
  "/training/confirmation/[code]": trainingConfirmationCodeHelp,
  "/training/sampling-game": trainingSamplingGameHelp,
  "/roles/behavioral-standards/[shiftboardId]":
    rolesBehavioralStandardsShiftboardIdHelp,
  "/forms/[formId]": formsFormIdHelp,
  "/photos": photosHelp,
  "/reports": reportsHelp,
  "/contact": contactHelp,
  "/census-survey-reminders": censusSurveyRemindersHelp,
  "/unsubscribe": unsubscribeHelp,
  "/doodle": doodleHelp,
  "/help": helpHelp,
  "/lead-shifts": leadShiftsHelp,
  "/data-entry": dataEntryHelp,
  "/volunteers": volunteersHelp,
  "/roles": rolesHelp,
  "/roles/[roleId]/volunteers": rolesRoleIdVolunteersHelp,
  "/forms": formsHelp,
  "/forms/[formId]/edit": formsFormIdEditHelp,
  "/forms/[formId]/answers": formsFormIdAnswersHelp,
  "/results": resultsHelp,
  "/drafts": draftsHelp,
  "/passcode-reset": passcodeResetHelp,
  "/home": homeHelp,
  "/emails": emailsHelp,
  "/shared-text": sharedTextHelp,
  "/content-calendar": contentCalendarHelp,
  "/settings": settingsHelp,
  "/dates": datesHelp,
  "/publishing": publishingHelp,
  "/permissions": permissionsHelp,
  "/logs": logsHelp,
  "/saps": sapsHelp,
  "/printing": printingHelp,
  "/qr-codes": qrCodesHelp,
  "/provision-tablet": provisionTabletHelp,
  "/provision": provisionHelp,
  "/shifts/categories": shiftsCategoriesHelp,
  "/shifts/positions": shiftsPositionsHelp,
  "/shifts/positions/create": shiftsPositionsCreateHelp,
  "/shifts/positions/update/[positionId]": shiftsPositionsUpdatePositionIdHelp,
  "/shifts/types": shiftsTypesHelp,
  "/shifts/types/create": shiftsTypesCreateHelp,
  "/shifts/types/update/[typeId]": shiftsTypesUpdateTypeIdHelp,
};
