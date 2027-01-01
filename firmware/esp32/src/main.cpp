#include <Arduino.h>
#include <ArduinoJson.h>
#include <WiFi.h>
#include <WebServer.h>
#include <esp_system.h>
#include "controller.hpp"

#if __has_include("secrets.h")
#include "secrets.h"
#else
constexpr char WIFI_SSID[]="";
constexpr char WIFI_PASSWORD[]="";
constexpr char ADMIN_PASSWORD[]="";
#endif

// API bench only: no pinMode, no digitalWrite, no physical pump/coin interface.
WebServer server(80);
Controller controller;
String session;
uint32_t sessionStart=0,lastTick=0,clockAt=0,blockedAt=0;
uint64_t clockEpoch=0;
unsigned failed=0;
bool blocked=false,reported=false,configured=false;
constexpr uint32_t sessionTtl=8UL*60*60*1000;

uint64_t epochMs() {return clockEpoch+static_cast<uint32_t>(millis()-clockAt);}
void advanceClock() {
  uint32_t delta=millis()-clockAt;
  clockEpoch+=delta;clockAt+=delta;
}
bool light() {
  const auto& s=controller.settings;
  if(s.lightMode!="auto") return s.lightMode=="on";
  if(s.on==s.off || epochMs()<1700000000000ULL) return false;
  unsigned minute=(epochMs()/60000+420)%1440;
  char current[6];snprintf(current,sizeof(current),"%02u:%02u",minute/60,minute%60);
  std::string now=current;
  return s.on<s.off ? now>=s.on && now<s.off : now>=s.on || now<s.off;
}
void reply(int status,JsonDocument& doc) {
  String output;
  serializeJson(doc,output);
  server.sendHeader("Cache-Control","no-store");
  server.sendHeader("X-Content-Type-Options","nosniff");
  server.send(status,"application/json; charset=utf-8",output);
}
void fail(int status,const char* error) {JsonDocument doc;doc["error"]=error;reply(status,doc);}
bool auth() {
  if(session.length()==0 || millis()-sessionStart>=sessionTtl || server.header("Authorization")!="Bearer "+session) {
    fail(401,"Unauthorized or expired session");return false;
  }
  return true;
}
bool body(JsonDocument& doc) {
  if(!server.hasArg("plain") || server.arg("plain").length()>4096 || deserializeJson(doc,server.arg("plain")) || !doc.is<JsonObject>()) {
    fail(400,"Invalid JSON");return false;
  }
  return true;
}
void settingsJson(JsonObject o,const Settings& s) {
  auto prices=o["seconds"].to<JsonObject>();
  prices["1"]=s.seconds[0];prices["2"]=s.seconds[1];prices["5"]=s.seconds[2];
  o["flow"]=s.flow;o["on"]=s.on;o["off"]=s.off;o["lightMode"]=s.lightMode;
  o["roMode"]=s.roMode;o["roDelaySeconds"]=s.roDelaySeconds;o["roStartPercent"]=s.roStartPercent;
}
void snapshot() {
  JsonDocument doc;
  doc["apiVersion"]=2;doc["deviceMode"]="bench";doc["simulationAllowed"]=true;
  doc["remoteDispenseAllowed"]=true;doc["now"]=epochMs();doc["light"]=light();
  settingsJson(doc["settings"].to<JsonObject>(),controller.settings);
  auto sim=doc["sim"].to<JsonObject>();
  sim["liters"]=controller.liters;sim["ro"]=controller.ro;
  if(controller.roDelay<0) sim["roDelay"]=nullptr;else sim["roDelay"]=controller.roDelay;
  sim["credit"]=controller.credit;sim["queued"]=controller.queued;sim["remaining"]=controller.remaining;
  sim["dispensing"]=controller.dispensing;
  if(controller.roundId==0) sim["roundId"]=nullptr;else sim["roundId"]=controller.roundId;
  auto entries=doc["entries"].to<JsonArray>();
  for(const auto& e:controller.entries) {
    auto item=entries.add<JsonObject>();
    item["id"]=e.id;item["roundId"]=e.roundId;item["time"]=e.time;item["amount"]=e.amount;
    item["seconds"]=e.seconds;item["status"]=e.status;
  }
  reply(200,doc);
}
bool validTime(const std::string& s) {
  return s.size()==5 && s[2]==':' && s[0]>='0' && s[0]<='2' &&
    s[1]>='0' && s[1]<='9' && (s[0]!='2'||s[1]<='3') &&
    s[3]>='0' && s[3]<='5' && s[4]>='0' && s[4]<='9';
}
bool parseSettings(JsonDocument& doc,Settings& s) {
  if(!doc["flow"].is<double>() || !doc["roDelaySeconds"].is<int>() || !doc["roStartPercent"].is<int>() ||
    !doc["on"].is<const char*>() || !doc["off"].is<const char*>() ||
    !doc["lightMode"].is<const char*>() || !doc["roMode"].is<const char*>()) return false;
  s.flow=doc["flow"].as<double>();s.roDelaySeconds=doc["roDelaySeconds"].as<int>();s.roStartPercent=doc["roStartPercent"].as<int>();
  s.on=doc["on"].as<const char*>();s.off=doc["off"].as<const char*>();
  s.lightMode=doc["lightMode"].as<const char*>();s.roMode=doc["roMode"].as<const char*>();
  const char* keys[]={"1","2","5"};
  for(int i=0;i<3;i++) {
    JsonVariant v=doc["seconds"][keys[i]];if(!v.is<int>()) return false;
    s.seconds[i]=v.as<int>();if(s.seconds[i]<1||s.seconds[i]>3600) return false;
  }
  return std::isfinite(s.flow)&&s.flow>=.1&&s.flow<=100&&s.roDelaySeconds>=0&&s.roDelaySeconds<=3600&&
    s.roStartPercent>=1&&s.roStartPercent<=94&&validTime(s.on)&&validTime(s.off)&&
    (s.lightMode=="auto"||s.lightMode=="on"||s.lightMode=="off")&&
    (s.roMode=="threshold"||s.roMode=="off"||s.roMode=="immediate");
}
void login() {
  if(blocked && millis()-blockedAt<30000) {fail(429,"Retry after 30 seconds");return;}
  blocked=false;
  JsonDocument doc;if(!body(doc)) return;
  const char* entered=doc["password"]|"";
  if(strcmp(entered,ADMIN_PASSWORD)!=0) {
    if(++failed>=5) {failed=0;blocked=true;blockedAt=millis();}
    fail(401,"Invalid password");return;
  }
  failed=0;
  // Browser-provided time is for bench display only, not a trusted production clock.
  uint64_t requested=doc["now"]|uint64_t(0);
  if(requested>=1700000000000ULL && requested<=4102444800000ULL) {clockEpoch=requested;clockAt=millis();}
  uint8_t bytes[32];esp_fill_random(bytes,sizeof(bytes));char hex[65]={0};
  for(unsigned i=0;i<sizeof(bytes);i++) snprintf(hex+i*2,3,"%02x",bytes[i]);
  session=hex;sessionStart=millis();
  JsonDocument response;response["token"]=session;response["expiresIn"]=sessionTtl/1000;reply(200,response);
}
void commands() {
  if(!auth()) return;
  JsonDocument doc;if(!body(doc))return;
  std::string action=doc["action"]|"";
  bool ok=false;
  if(action=="coin" && doc["amount"].is<int>()) ok=controller.coin(doc["amount"].as<int>(),epochMs());
  else if(action=="level" && doc["liters"].is<double>()) ok=controller.level(doc["liters"].as<double>());
  else if(action=="start") ok=controller.start();
  else if(action=="pause") {controller.pause();ok=true;}
  else if(action=="cancel") ok=controller.cancel();
  if(!ok) {fail(400,"Command rejected (water level, credit, busy, invalid input or bench history full)");return;}
  snapshot();
}
void putSettings() {
  if(!auth())return;
  JsonDocument doc;if(!body(doc))return;
  Settings s;
  if(!parseSettings(doc,s)||!controller.update(s)) {fail(400,"Invalid settings or credit pending");return;}
  snapshot();
}
void setup() {
  Serial.begin(115200);
  if(strlen(WIFI_SSID)==0 || strlen(ADMIN_PASSWORD)<8) {Serial.println("Configure secrets.h (Wi-Fi and admin password >= 8 chars). No GPIO enabled.");return;}
  configured=true;clockAt=lastTick=millis();
  WiFi.mode(WIFI_STA);WiFi.setAutoReconnect(true);WiFi.begin(WIFI_SSID,WIFI_PASSWORD);
  const char* keys[]={"Authorization"};server.collectHeaders(keys,1);
  server.on("/api/v2/login",HTTP_POST,login);
  server.on("/api/v2/logout",HTTP_POST,[](){if(!auth())return;session="";JsonDocument doc;doc["ok"]=true;reply(200,doc);});
  server.on("/api/v2/snapshot",HTTP_GET,[](){if(auth())snapshot();});
  server.on("/api/v2/settings",HTTP_PUT,putSettings);
  server.on("/api/v2/commands",HTTP_POST,commands);
  server.onNotFound([](){fail(404,"Not found");});
  server.begin();
}
void loop() {
  if(!configured) {delay(100);return;}
  uint32_t now=millis(),delta=now-lastTick;
  if(delta>=250) {controller.advance(delta/1000.0);lastTick=now;advanceClock();}
  if(WiFi.status()==WL_CONNECTED) {
    if(!reported) {Serial.print("BENCH API IP: ");Serial.println(WiFi.localIP());reported=true;}
    server.handleClient();
  } else reported=false;
  delay(2);
}
