# MetaWave Gospel administrator security policy and checklist (DRAFT)

**Status:** Draft for operational and legal review. This is not legal advice,
legal certification, or a statement that the service complies with every
applicable Tanzanian requirement. Obtain local professional advice before
adoption.

## Purpose and scope

This draft applies to every person granted administrator access to MetaWave
Gospel, including temporary reviewers. Administrators receive access only for
assigned operational duties. Access to Supabase, hosting, source control, and
payment-provider consoles must be separately authorized.

## Required controls

- Use an individual account; never share credentials or recovery links.
- Use a unique password and enable multi-factor authentication wherever the
  identity provider supports it.
- Grant the minimum role and access needed. Assign the app's administrator
  claim through trusted Supabase administration, never user-editable metadata.
- Review administrator access at least quarterly and remove it immediately
  when the person leaves the role or no longer needs it.
- Do not export, copy, or disclose user emails, dates of birth, support
  messages, or account details except when necessary for an authorized task.
- Use staging/test data for debugging. Do not copy production personal data
  into local machines, screenshots, issue trackers, or test fixtures.
- Review each upload for completeness and appropriateness before publication.
  Do not represent an upload as licensed or rights-cleared without evidence.
- Do not download or use service-role, signing, or payment secrets in browser
  code, mobile packages, shared documents, or personal devices.
- Keep operational records to the minimum needed. Do not alter or delete
  records to conceal an error or incident.

## Incident handling

1. Stop the suspected unauthorized access or disclosure when safe to do so.
2. Preserve relevant timestamps and audit information; do not share exposed
   credentials in chat or issue trackers.
3. Notify the project owner using the approved private channel as soon as
   possible, including the affected system and known scope.
4. The project owner coordinates credential revocation/rotation, access
   review, evidence preservation, and any required communications with
   affected users, providers, or authorities after professional advice.
5. Record corrective actions and the date access was restored or removed.

## Administrator acceptance

Before access is granted, the administrator should acknowledge that they:

- have read and will follow the approved policy and least-privilege rules;
- will protect personal information and report suspected incidents promptly;
- will review only content needed for their role and will not make unsupported
  claims about licensing, safety, or payment status;
- understand that access may be suspended or removed for misuse; and
- will return or securely delete information obtained through the role when
  access ends, subject to the project owner's retention instructions.

The project owner should retain the administrator's acknowledgement, role,
grant date, review date, and revocation date in an access register. Have local
counsel review the wording and any employment/contract implications before
using it as a binding agreement.
