# Setting up the Google Sheet (about ten minutes, once)

You need the CRM website open in one tab and Google Sheets in another, on a computer.

1. **Make a blank Sheet.** Go to sheets.new, signed in to the Google account that should own it. Name it, for example, *Recruiting
   CRM*. Do not use an existing workbook.
2. **Open the script editor.** In the Sheet, choose **Extensions**, then **Apps Script**. A new tab opens with a file called `Code.gs`.
3. **Paste the script.** Delete everything in `Code.gs`, paste the whole of this folder's `Code.gs`, and check that the line near the
   top that starts with `const SITE` holds your website's address.
4. **Limit its permissions.** In the script editor choose the gear (**Project Settings**) and tick **Show "appsscript.json" manifest
   file in editor**. Go back to the editor (**< >**), open `appsscript.json`, and replace its contents with this folder's
   `appsscript.json`. This limits the script to this one Sheet and to files it creates itself, and switches on the Drive service that the
   daily backup needs. Choose the save icon.
5. **Reload the Sheet.** A menu called **CRM** appears after a few seconds, to the right of Help.
6. **Make a Sheet key.** On the CRM website, open **Theme and settings**, then **Connect the Sheet**. Copy the key it shows. It is
   shown once, and it opens only the sync.
7. **Connect.** In the Sheet, choose **CRM**, then **Connect**. Review the authorization screen against the supplied manifest and the code. Stop if the account, service or scopes differ from what you intended. After authorization, choose **CRM → Connect** again and paste only the Sheet key.

**What success looks like:** a message says "Connected". Thirteen tabs fill in (People, Applications, Dates, Firms, Outreach, Chats, Notes,
Tasks, Tests, Promises, Introductions, Their news and Writing rules), with **Questions** and **Sync** beside them. The website's menu says
"Sheet synced just now".

**A Sheet that was connected before version 0.6.0** keeps its eight tabs and goes on working. To get the five new tabs and the new columns, choose
**CRM**, **Sync now** first, so that nothing you typed is left behind, and then **CRM**, **Rebuild every tab**, once. Your old tabs are kept as
hidden copies. An edit that was not synced before stays in the hidden copy and is not sent.

**Try it:** change one person's **Next step** in the Sheet, choose **CRM**, **Sync now**, and open that person on the website. Then undo
it on the website under **History**, sync again, and watch the cell go back.

Never paste the key into a chat, a cell or a screenshot. If it gets out, make a new one on the website. The old one stops working.

**Check the backup once.** In the script editor choose the function **backup** next to **Run**, and press **Run**. A folder called **High
Finance CRM backups** should receive a ZIP file in your Drive. If the log says "Drive answered 403", check the Drive service and account permissions. If it is disabled, press **+**
beside **Services**, choose **Drive API**, version **v3**, press **Add**, and run it again. Setups made before version 0.5.0 need this once.

## Using it

- Edit white cells. Grey ones are worked out by the CRM.
- To add someone, type in the first empty row of **People**. Name is the only thing needed.
- To move an application, fill in **Add a step** and **Step date** on **Applications**.
- An amber ID means that row needs a look. Point at it to read why. The **Sync** tab lists them all.

## If something looks wrong

| You see | Do this |
|---|---|
| "Not synced" with a reason | Nothing was lost. Fix what it says, or wait for the next run |
| "Paused", with a number of rows | Undo the slip with Edit, Undo. If it was meant, choose **CRM**, **Send a large change** |
| "The CRM was restored or replaced" | Choose **CRM**, **Rebuild every tab**. Your old tabs are kept as hidden copies |
| The website says it last synced hours ago | Open the Sheet, choose **CRM**, **Sync now**, and read the message |
| The CRM menu is missing | Reload the Sheet and wait a few seconds |

To stop for good, choose **CRM**, **Stop syncing**, and **Disconnect** on the website.
