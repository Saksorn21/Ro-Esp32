#include "../firmware/esp32/src/controller.hpp"
#include <cassert>
#include <iostream>

int main() {
  Controller c;
  assert(c.level(20));assert(!c.coin(5,1));assert(c.entries.empty());
  assert(c.level(150));assert(c.coin(1,10));assert(c.coin(2,10));assert(c.coin(5,10));
  assert(c.credit==8&&c.queued==80);assert(c.start());c.advance(30);assert(c.level(20));
  assert(!c.dispensing&&c.remaining==50&&c.entries[0].status=="interrupted");
  assert(c.level(150));c.advance(5);assert(c.remaining==50);assert(c.start());c.advance(100);
  assert(!c.dispensing&&c.credit==0&&c.entries[0].status=="completed"&&c.entries.size()==3);
  assert(c.coin(5,20));assert(c.cancel());assert(c.entries[0].status=="cancelled");
  Controller low;low.settings.flow=60;low.settings.roMode="off";
  assert(low.level(20.5));assert(low.coin(1,0));assert(low.start());low.advance(1);
  assert(low.liters==20&&low.remaining==9.5&&!low.dispensing);
  std::cout<<"PASS firmware bench controller: low water, 8 baht, interrupted, refill, complete, cancel, cutoff\n";
}
