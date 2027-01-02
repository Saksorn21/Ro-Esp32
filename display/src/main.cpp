#include <Arduino.h>
#include <SPI.h>
#include <Adafruit_ILI9341.h>
#include <lvgl.h>
#include <math.h>

// Example pins only. Check the cabinet IO map before connecting the display.
constexpr int SCK_PIN=12, MOSI_PIN=11, CS_PIN=10, DC_PIN=9, RESET_PIN=8;
Adafruit_ILI9341 lcd(&SPI, DC_PIN, CS_PIN, RESET_PIN);
alignas(4) static uint16_t pixels[320*20];

static void flush(lv_display_t *d, const lv_area_t *r, uint8_t *data) {
    int w=r->x2-r->x1+1, h=r->y2-r->y1+1;
    lcd.startWrite();
    lcd.setAddrWindow(r->x1,r->y1,w,h);
    lcd.writePixels(reinterpret_cast<uint16_t*>(data), w*h);
    lcd.endWrite();
    lv_display_flush_ready(d);
}

static lv_obj_t *panel(lv_obj_t *parent, uint32_t color, int opacity) {
    auto *o=lv_obj_create(parent);
    lv_obj_remove_style_all(o);
    lv_obj_remove_flag(o, LV_OBJ_FLAG_SCROLLABLE); lv_obj_remove_flag(o, LV_OBJ_FLAG_CLICKABLE);
    lv_obj_set_style_radius(o,10,0);
    lv_obj_set_style_bg_color(o,lv_color_hex(color),0);
    lv_obj_set_style_bg_opa(o,opacity,0);
    return o;
}
static lv_obj_t *label(lv_obj_t *parent,const char *text,uint32_t color,const lv_font_t *font) {
    auto *o=lv_label_create(parent);
    lv_label_set_long_mode(o,LV_LABEL_LONG_CLIP);
    lv_obj_set_style_text_align(o,LV_TEXT_ALIGN_CENTER,0);
    lv_obj_set_style_text_color(o,lv_color_hex(color),0);
    lv_obj_set_style_text_font(o,font,0);
    lv_label_set_text(o,text);
    return o;
}
#include "layout.h"

static lv_obj_t *bubble[6];
static bool dispensing=false;
static float strength=0;
static uint32_t lastFrame;

// Call from the LVGL task after the controller confirms dispensing.
void setDispensing(bool active) {
    if(active==dispensing) return;
    dispensing=active;
    lv_label_set_text(ui.system_status,active?"DISPENSING":"READY");
    lv_label_set_text(ui.pump_status,active?"PUMP  ON":"PUMP  OFF");
}
static void animateWater(uint32_t now) {
    uint32_t dt=now-lastFrame;
    if(dt<50) return;
    lastFrame=now;
    if(!dispensing && strength==0) return;
    strength=constrain(strength+(dispensing?1.f:-1.f)*dt/700.f,0.f,1.f);
    float t=now*.001f;
    lv_obj_set_style_bg_opa(ui.water_glow, (int)(strength*(158+32*sinf(t*2.5f))),0);
    for(int i=0;i<6;i++){
        float u=fmodf(t/(1.8f+i*.27f)+i*.39f,1.f);
        int x=(i<3?15:235)+22*(i%3)+4*sinf(t*3+i);
        lv_obj_set_pos(bubble[i],x,54-51*u);
        lv_obj_set_style_border_opa(bubble[i],(int)(210*strength*sinf(u*PI)),0);
    }
}
void setup(){
    Serial.begin(115200);
    SPI.begin(SCK_PIN,-1,MOSI_PIN,CS_PIN);
    lcd.begin(24000000);
    lcd.setRotation(1);
    lv_init();
    lv_tick_set_cb([]()->uint32_t{return millis();});
    auto *d=lv_display_create(320,240);
    lv_display_set_color_format(d,LV_COLOR_FORMAT_RGB565);
    lv_display_set_buffers(d,pixels,nullptr,sizeof pixels,LV_DISPLAY_RENDER_MODE_PARTIAL);
    lv_display_set_flush_cb(d,flush);
    auto *s=lv_screen_active();
    lv_obj_set_style_bg_color(s,lv_color_hex(0x0C1729),0);
    layout(s);
    lv_obj_set_style_bg_grad_color(ui.water_glow,lv_color_hex(0x103457),0);
    lv_obj_set_style_bg_grad_dir(ui.water_glow,LV_GRAD_DIR_VER,0);
    for(int i=0;i<6;i++){
        auto *o=bubble[i]=panel(ui.water_glow,0,0);
        int size=5+(i*7)%9;
        lv_obj_set_size(o,size,size);
        lv_obj_set_style_radius(o,LV_RADIUS_CIRCLE,0);
        lv_obj_set_style_border_width(o,1,0);
        lv_obj_set_style_border_color(o,lv_color_hex(0x97F5FF),0);
        lv_obj_set_style_border_opa(o,0,0);
    }
}
void loop(){
    // Display test only. No relay or pump outputs.
    int c=Serial.read();
    if(c=='1'||c=='0') setDispensing(c=='1');
    animateWater(millis());
    lv_timer_handler();
    delay(5);
}

