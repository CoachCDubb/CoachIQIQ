# Create your CoachIQ school project

Use a school-managed Google account authorized to create projects. If your district manages Google Cloud, ask its administrator to create the project inside the school organization and give you access. Keep the pilot project intact.

## 1 · Create a separate project

1. Open [Firebase Console](https://console.firebase.google.com/) and confirm the account in the upper right.
2. Choose **Create a project** or **Add project**. If IT already created a Google Cloud project, choose **Add Firebase to a Google Cloud project** and select that approved project instead.
3. Use a name like **CoachIQ Basketball School**. Copy the unique **Project ID** Firebase shows. The ID is public and permanent. Leave student names out of it. Check the organization with IT before continuing.
4. Optional Analytics and Gemini features can stay off. Complete creation. No billing upgrade is needed for the initial configuration check. Ask the school before connecting billing or enabling paid backups.

## 2 · Set up the new project

Check the Project ID under **Project settings → General** before each step.

- **Web app** · On Project overview choose **Add app → Web** (the </> icon). Register **CoachIQ GameDay**. Leave Hosting setup unchecked. Continue to console. Skip the SDK code.
- **Authentication** · Open **Build → Authentication → Get started → Sign-in method**. Enable **Email/Password**, **Google** with the approved support email, and **Anonymous** for manager pairing. Email link sign-in is optional. Under Settings check both default authorized domains for the new project.
- **Database** · Open **Build → Firestore Database → Create database**. Choose Standard edition, Native mode, database ID **(default)** and the school-approved location. Confirm the location with IT first as it cannot be changed in place. Start in **production mode** with locked rules. This setting does not publish the app.

## 3 · Check without deploying

After PR #309 merges, open [Google Cloud Shell](https://shell.cloud.google.com/) under the same account. Paste this entire block. Enter the new Project ID at the prompt. The check reads Web app and database metadata, builds locally and prints a release folder. It does not publish, migrate records, change permissions or enable billing.

```sh
workdir=$(mktemp -d) &&
git clone --depth 1 https://github.com/CoachCDubb/CoachIQIQ.git "$workdir/coach" &&
cd "$workdir/coach/foundation" &&
npm ci &&
read -r -p "School Firebase project ID: " PROJECT &&
npm run school:check -- "$PROJECT"
```

Look for **Web app and default Firestore Native database verified** and **no deployment**. Keep the shell open. If the check fails, confirm the sign-in account, exact project ID, one Web app and the default database. If multiple Web apps exist, use the manual build in [Production and recovery](PRODUCTION.md).

## 4 · Stop before going live

Share only the project ID and success message or a redacted error with your setup helper. Never send a password, verification code, private key, debug log or player list. The check does not test provider settings, actual sign-in, restore capability or school approval. Have IT verify those items before releasing real records. Follow [Production and recovery](PRODUCTION.md) for the separate approved deployment and rehearsal. Pilot accounts and data stay separate.
