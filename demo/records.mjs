// Fixture for one account exploring several paths. Peers are contacts, not additional accounts.
// Use the same validators, references, generated IDs and revision ledger as other saves.
import { madeUp as foundation } from "../crm/web/made-up.js";
import { shift } from "../crm/shared/views.js";

const teams = [
  ["Loopfern Systems", "company", "Portland", "Platform", "Software Engineering Intern", "LF-41", "Nico Alderwick", "Staff engineer", "alum", "Bring a trace that shows where an API call stalled."],
  ["Pocket Orchard", "company", "Austin", "Discovery", "Associate Product Manager", "PO-72", "Amaya Larkspur", "Product lead", "mentor", "Walk through one customer interview and the feature you decided against."],
  ["Cobalt Row Advisory", "company", "Chicago", "Operations", "Strategy Consulting Intern", "CR-05", "Kai Brindle", "Consultant", "alum", "Practice a capacity case before working on pricing."],
  ["Plum Quay Studio", "company", "Denver", "Brand", "Growth Marketing Fellow", "PQ-22", "Ada Mossbank", "Marketing director", "colleague", "Send the campaign brief with the two headline variants."],
  ["Groveglass Institute", "school", "Boston", "Climate lab", "Research Assistant", "GI-18", "Dr. Mina Fielding", "Principal investigator", "professor", "The lab is measuring heat islands around public libraries."],
  ["Briar Arc Health", "company", "Seattle", "Care operations", "Health Analytics Intern", "BA-50", "Rin Westlake", "Clinical data analyst", "contact", "Ask how the team tests its wait-time forecasts."],
  ["Marigold Street Law", "company", "Atlanta", "Public interest", "Legal Research Fellow", "MS-81", "Sasha Dovetail", "Supervising attorney", "recruiter", "A two-page writing sample is enough."],
  ["Canoe Thread", "company", "Oakland", "Founding team", null, null, "Jae Bayleaf", "Co-founder", "colleague", "Introduced the two designers at a volunteer build day. The beta opens in spring."],
];
const peers = [
  ["Ren Glade", "Investment banking applicant", "Practicing merger questions on Thursdays."],
  ["Taro Wren", "Private equity candidate", "Traded case notes after the student investing panel."],
  ["Anya Mossvale", "Private credit candidate", "Working on the downside case for a software borrower."],
  ["Leo Glenhaven", "Software engineering candidate", "Pairing on a queue implementation this month."],
  ["Gia Wicker", "Product management candidate", "Testing a grocery planning prototype."],
  ["Remi Pinehill", "Consulting candidate", "We take turns leading market sizing cases."],
  ["Elia Fern", null, "Longtime friend from the neighborhood garden. Prefers a walk to a call."],
];
export async function madeUp(today) {
  const m = await foundation(today);
  const cycle = m.rows().cycle.find(x => x.active).id;
  const d = n => shift(today,n);
  const add = (type,set,as) => ({do:"add",type,set,as});
  let seq=0;
  const save = async (offset,changes,reason,who="website") => m.save({
    request:"capital-sample-"+String(++seq).padStart(4,"0"), day:d(offset),
    at:d(offset)+"T16:"+String(seq%60).padStart(2,"0")+":00Z", owner:who!=="mail",who,changes,reason
  });
  const names = {};
  for (const [i,[org,kind,office,team,role,req,name,title,circle,body]] of teams.entries()) {
    const ago=-35+i;
    const r=await save(ago,[
      add("firm",{name:org,kind,offices:office,groups:team,tier:2},"org"),
      add("person",{name,title,office,team,firm:"@org",origin:"event",strength:"warm",contact:"open",connection:"Community careers evening",remember:body},"speaker"),
      add("contact",{person:"@speaker",kind:"email",value:"speaker"+(i+1)+"@example.org",status:"works"}),
      add("keep",{person:"@speaker",circle,every:i%2?"w6":"w8",why:body}),
      ...(role?[add("role",{name:role,kind:"job",firm:"@org",cycle,office,team,requisition:req,eligible:"yes",fit:3,value:2,prep:2},"job")]:[])
    ],"Career evening · "+team);
    const {speaker,job}=r.names;
    names[org]=speaker;
    await save(-17+i,[
      add("meeting",{name:team+" conversation",purpose:circle==="mentor"?"mentoring":"networking",day:d(-17+i),state:"done",came_from:"event",minutes:25,thanked:1},"talk"),
      add("meeting_person",{meeting:"@talk",person:speaker}),
      add("note",{kind:"advice",person:speaker,day:d(-17+i),meeting:"@talk",body})
    ],"Conversation with "+name);
    if(!job) continue;
    if (i>=5) {
      await save(-4,[add("role_date",{role:job,kind:"deadline",day:d(i+3),certainty:"confirmed"})],"Posting deadline");
      continue;
    }
    const sub=await save(-13+i,[
      add("application",{role:job,route:"warm"},"app"),
      add("stage",{application:"@app",stage:"submitted",day:d(-13+i),state:"done",certainty:"confirmed"})
    ],"Submitted · "+role);
    const step=(stage,offset,extra={})=>add("stage",{application:sub.names.app,stage,day:d(offset),state:offset>0?"scheduled":"done",certainty:"confirmed",...extra});
    if(i===0) await save(-2,[step("interview",-2,{round:"first",note:"Debugged an intermittent cache miss."})],"Engineering screen");
    if(i===1) await save(-1,[step("interview",3,{round:"first",at:d(3)+"T18:00:00Z",note:"Portfolio review and product critique."})],"Product design interview");
    if(i===2) await save(-3,[step("rejected",-3)],"Application update");
    if(i===3) await save(-1,[add("task",{application:sub.names.app,person:speaker,name:"Share the campaign portfolio with Ada",kind:"follow_up",state:"open",level:"normal",due_day:d(1)})],"Portfolio follow-up");
    if(i===4) await save(-1,[step("receipt",-1,{mail:"synthetic-groveglass-receipt"})],"Source: Email, Groveglass · Research application received","mail");
  }
  for(const [i,[name,title,remember]] of peers.entries()) {
    const friend=!title;
    const r=await save(-45+i,[
      add("person",{name,title,remember,origin:friend?"existing":"peer",strength:friend?"strong":"warm",contact:"open",connection:friend?"Neighborhood garden":"Peer practice circle"},"peer"),
      add("contact",{person:"@peer",kind:"email",value:name.toLowerCase().replace(" ",".")+"@example.net",status:"works"}),
      add("keep",{person:"@peer",circle:friend?"friend":"peer",every:friend?"w4":"w8",why:remember})
    ],friend?"A longtime friend":"Practice partner");
    if(!friend) continue;
    const person=r.names.peer;
    for(const [n,place,body] of [[-31,"Garden shed","We sorted the seed packets and set aside the last purple beans."],[-5,"Riverside path","Elia found a studio for the neighborhood print exchange. Bring two small linocuts."]]) {
      await save(n,[
        add("meeting",{name:"Walk with Elia",purpose:"peer",came_from:"existing",day:d(n),place,minutes:45,state:"done",thanked:1},"walk"),
        add("meeting_person",{meeting:"@walk",person}),
        add("note",{kind:"personal",meeting:"@walk",person,day:d(n),body})
      ],place);
    }
    await save(-3,[
      add("moment",{person,kind:"personal",what:"Elia is hosting a print exchange",day:d(6),certainty:"confirmed"}),
      add("promise",{person,who:"me",what:"Bring two prints to the exchange",day:d(-3),follow_day:d(5),state:"open"}),
      add("note",{person,kind:"next",body:"Ask how the first printmaking class went.",day:d(-3)})
    ],"Plans for the print exchange");
  }
  await save(-2,[add("intro",{giver:names["Canoe Thread"],other:names["Pocket Orchard"],state:"made",day:d(-26),made_day:d(-22),note:"Jae introduced us after the design meetup."})],"Introduction to Amaya");
  return m;
}
