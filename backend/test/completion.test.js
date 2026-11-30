import test from "node:test";
import assert from "node:assert/strict";
import { extractProfile } from "../lib/profile.js";
import { evaluateScheme } from "../lib/scheme-rule-engine.js";
import { currentSeason, getCropAdvice } from "../lib/crop-advice-v3.js";
import { weatherWarnings } from "../adapters/weather.js";
import { converse } from "../lib/conversation.js";
import { clearSessions, listPriceAlerts, getSession } from "../lib/session-store.js";
import { listTickets } from "../lib/tickets.js";
import { verifyReplyNumbers } from "../lib/number-verifier.js";

test.beforeEach(() => clearSessions());
test("converts guntha to acres", () => assert.equal(extractProfile("40 guntha wheat").land_acres, 1));
test("uses dynamic Indian crop seasons", () => { assert.equal(currentSeason(1),"rabi"); assert.equal(currentSeason(7),"kharif"); assert.equal(currentSeason(4),"zaid"); });
test("evaluates five farmer profiles deterministically", () => {
  const scheme={rules:{requires:["district","land_acres"],states:["Uttar Pradesh"],note:"verify"}};
  const profiles=[{state:"Uttar Pradesh",district:"Hardoi",land_acres:2},{state:"Uttar Pradesh",district:"Sitapur",land_acres:1},{state:"Uttar Pradesh",district:"Lucknow",land_acres:3},{state:"Bihar",district:"Patna",land_acres:2},{state:"Uttar Pradesh",district:"Hardoi"}];
  assert.deepEqual(profiles.map((p)=>evaluateScheme(scheme,p).status),["possible","possible","possible","not_eligible","needs_info"]);
});
test("covers rain, heat, humidity and frost warning rules",()=>{ const warnings=weatherWarnings({rain_48h_mm:11,max_temp_c:41,humidity_3d_percent:86,frost_risk:true},"en"); assert.equal(warnings.length,4); });
test("mandi answer includes MSP comparison",async()=>{const result=await converse({session_id:"demo-msp",text:"wheat mandi price",language:"en"});assert.equal(result.data.msp,2610);assert.match(result.reply_text,/MSP/i);});
test("price alert is durable",async()=>{await converse({session_id:"demo-alert",text:"price alert",intent:"price_alert",language:"en"});assert.equal(listPriceAlerts("demo-alert").length,1);});
test("help ticket is durable and includes helpline",async()=>{const result=await converse({session_id:"demo-help-durable",text:"human help",intent:"human_help",language:"en"});assert.equal(listTickets().length,1);assert.match(result.reply_text,/1800-180-1551/);});
test("rejects audio that is not 16 kHz mono",async()=>{await assert.rejects(converse({session_id:"demo-audio",audio:{base64:"AA==",mime_type:"audio/wav",sample_rate:8000,channels:1},language:"en"}),error=>error.status===400);});
test("returns a Bhojpuri mandi response",async()=>{const result=await converse({session_id:"demo-bho",text:"gehun ka bhaw",language:"bho"});assert.equal(result.language,"bho");assert.equal(result.intent,"mandi_price");assert.match(result.reply_text,/बा|लीं/);});
test("deleting a session removes its alerts and support tickets",async()=>{const id="demo-delete-related";await converse({session_id:id,text:"price alert",intent:"price_alert",language:"en"});await converse({session_id:id,text:"human help",intent:"human_help",language:"en"});assert.equal(listPriceAlerts(id).length,1);assert.equal(listTickets().filter((ticket)=>ticket.session_id===id).length,1);await converse({session_id:id,text:"delete my data",language:"en"});assert.equal(listPriceAlerts(id).length,0);assert.equal(listTickets().filter((ticket)=>ticket.session_id===id).length,0);});
test("does not persist profile fields before consent",async()=>{const id="private-profile";const result=await converse({session_id:id,text:"wheat in Hardoi 2 acres",intent:"profile",language:"en",profile:{consent:false}});assert.equal(result.profile.district,"Hardoi");assert.deepEqual(getSession(id).profile,{consent:false});});
test("number verifier rejects a number absent from tool output",()=>{assert.equal(verifyReplyNumbers("The price is 9999",{modal_price:2425}).verified,false);assert.equal(verifyReplyNumbers("The price is 2425",{modal_price:2425}).verified,true);});
test("crop advice selects sowing, fertilizer, irrigation and pest guidance",async()=>{const profile={district:"Hardoi",crop:"wheat",soil:"loam",water:"medium"};for(const [query,topic] of [["when to sow wheat","sowing"],["fertilizer for wheat","fertilizer"],["irrigation for wheat","irrigation"],["wheat pest spray","pest"]]){const result=await getCropAdvice(profile,"en",query);assert.equal(result.topic,topic);assert.ok(result.reply.length>40);}});
