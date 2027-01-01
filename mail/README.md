# Connecting your email (about five minutes, once)

A small script in your Google account looks at the recruiting emails that are **already saved in your Drive** and tells the CRM what
they say. It can only read. It has no permission to change a file, and it cannot reach your mailbox at all.

You need the CRM website open in one tab and Google in another, on a computer.

## What it needs to find

It does not bring your email into Drive. Something else has to do that already, and leave two things there:

- **A workbook** with a tab called `Email Index`, one row for each email, and these column names: `Time ET` (written like
  `Dec 29, 2026 5:49 PM ET`), `Folder` (`Sent` for your own messages), `Subject`, `Source domain` and `Mail key`.
- **A folder** with a text file for each day, called `MailText 2026-12-29` and so on. Each email in it starts with
  `##### MAIL <key> #####`, has a line that says `Text:`, and ends with `##### END <key> #####`.

If the text of an email is missing, the CRM goes by its subject and asks about the rest.

## Steps

1. **Make a new script.** Go to script.new, signed in to the Google account that owns those files. Name it, for example, *Recruiting
   CRM email*. Do not add this to a script you already have.
2. **Paste the script.** Delete everything in `Code.gs` and paste the whole of this folder's `Code.gs`.
3. **Fill in the settings** at the top: your website's address, your names, your school's email address, and the IDs of the workbook
   and the folder. An ID is the long part in the middle of a file's address. Under `skip` goes the address of a place you work, if any.
   A higher number of `days` lets the first run catch up on more.
4. **Limit its permissions.** Choose the gear (**Project Settings**) and tick **Show "appsscript.json" manifest file in editor**. Go
   back to the editor (**< >**), open `appsscript.json`, and replace its contents with this folder's `appsscript.json`. Save both files.
5. **Make an email key.** On the CRM website open **Theme and settings**, then under **Email** choose **Connect email**. Copy the key.
   It is shown once.
6. **Give the script the key.** Back in **Project Settings**, go down to **Script Properties**, choose **Add script property**, write
   `key` as the property, paste the key as the value, and save.
7. **Test once.** In the editor, choose **checkNow** in the list beside **Debug**, then **Run**. Review the authorization screen against the supplied manifest and the code. Stop if the account, service or scopes differ from what you intended. Use a separate evaluation project with fictional Drive inputs.

**What success looks like:** the log at the bottom says how many emails it looked at, how many it saved and how many wait for your
answer. On the website, **Theme and settings** says "Email read just now", and **Today** starts with **New since you last looked**.
After verifying the test, choose **connect** and run it once to perform an immediate check and start a half-hour timer. Choose **pause** to stop the timer.

Never paste the key into a chat, a cell or a screenshot. If it gets out, make a new one on the website. The old one stops working.

## If something looks wrong

| You see | Do this |
|---|---|
| "Fill in the settings" or "Add the key first" | Do that step, save, and run **connect** again |
| "Google Sheets API has not been used in project … or it is disabled" | Google is still switching it on for a new script. Wait a minute and run **connect** again |
| "Specified permissions are not sufficient" | A box was left empty. Run **connect** again and tick every one |
| "The … tab has no column called …" | The workbook in the settings is the wrong one, or a heading was renamed |
| "That key is not valid" | A newer key was made, or part of it was cut off. Make one on the website and replace the value |
| "The CRM did not answer about one of them" | Nothing was lost. The next run sends it again |
| The website says the text of your emails stopped arriving | The part that saves your email's text has stopped. This script carries on with the subjects |

To look now, run **checkNow**. To stop, run **pause**, and choose **Disconnect** on the website. What it did with each email is on the
website under **Theme and settings**, **See what it did**.
