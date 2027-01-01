#pragma once
// Bench-only model; no pin definitions, GPIO writes or real payment inputs.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <string>
#include <vector>

struct Settings {
  int seconds[3] = {10,20,50};
  double flow = 2;
  std::string on = "18:00", off = "06:00", lightMode = "auto", roMode = "threshold";
  int roDelaySeconds = 10, roStartPercent = 30;
};
struct Receipt {
  uint32_t id, roundId;
  uint64_t time;
  int amount, seconds;
  std::string status;
};
constexpr double low = 20, full = 190, capacity = 200;
struct Controller {

  Settings settings;
  double liters = 150, roDelay = -1, remaining = 0;
  int credit = 0, queued = 0;
  bool ro = false, dispensing = false;
  uint32_t roundId = 0, nextId = 1;
  std::vector<Receipt> entries;
  void mark(const char* status) {
    for (auto& e : entries) if (e.roundId == roundId) e.status = status;
  }
  void clearRound() {credit=queued=0;remaining=0;dispensing=false;roundId=0;}
  void pause() {if (dispensing) {dispensing=false;mark("interrupted");}}
  bool coin(int amount,uint64_t now) {
    int i=amount==1?0:amount==2?1:amount==5?2:-1;
    if (i<0 || liters<=low || dispensing || remaining>0 || entries.size()>=120) return false;
    int seconds=settings.seconds[i];
    if (queued+seconds>3600) return false;
    uint32_t id=nextId++;
    if (!roundId) roundId=id;
    entries.insert(entries.begin(),Receipt{id,roundId,now,amount,seconds,"accepted"});
    credit+=amount;queued+=seconds;return true;
  }
  bool start() {
    if (liters<=low || dispensing || (remaining<=0 && queued<=0)) return false;
    if (remaining<=0) remaining=queued;
    dispensing=true;return true;
  }
  bool cancel() {
    if (dispensing) return false;
    mark("cancelled");clearRound();return true;
  }
  bool level(double value) {
    if (!std::isfinite(value) || value<0 || value>capacity) return false;
    liters=value;if(liters<=low) pause();return true;
  }
  void advance(double elapsed) {
    if (!std::isfinite(elapsed) || elapsed<=0) return;
    double before=liters;
    if (dispensing) {
      double available=std::max(0.0,(liters-low)*60/settings.flow);
      double step=std::min(elapsed,std::min(remaining,available));
      liters=std::max(0.0,liters-settings.flow/60*step);
      remaining=std::max(0.0,remaining-step);
      if (remaining<0.000001) {mark("completed");clearRound();}
      else if (available<=step) {liters=std::min(liters,low);pause();}
    }
    if (settings.roMode=="off" || liters>=full) {ro=false;roDelay=-1;}
    else if (settings.roMode=="threshold") {roDelay=-1;if(liters<=settings.roStartPercent*2) ro=true;}
    else if (!ro) {
      if (roDelay>=0) roDelay=std::max(0.0,roDelay-elapsed);
      else if(liters<before) roDelay=settings.roDelaySeconds;
      if(roDelay==0) {ro=true;roDelay=-1;}
    }
    if(ro) {liters=std::min(full,liters+0.12*elapsed);if(liters>=full) ro=false;}
  }
  bool update(const Settings& s) {
    if (roundId && (settings.flow!=s.flow || !std::equal(settings.seconds,settings.seconds+3,s.seconds))) return false;
    if (settings.roMode!=s.roMode || settings.roDelaySeconds!=s.roDelaySeconds || settings.roStartPercent!=s.roStartPercent) {ro=false;roDelay=-1;}
    settings=s;return true;
  }
};
