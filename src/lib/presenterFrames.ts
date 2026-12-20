import lukasMid from "../assets/images/lukas_talk_mid_1797758828098.jpg";
import lukasOpen from "../assets/images/lukas_talk_open_1797758828852.jpg";
import lukasBlink from "../assets/images/lukas_blink_1797758829469.jpg";

import mateoClosed from "../assets/images/mateo_closed_1797758863529.jpg";
import mateoMid from "../assets/images/mateo_talk_mid_1797758886781.jpg";
import mateoOpen from "../assets/images/mateo_talk_open_1797758885972.jpg";
import mateoBlink from "../assets/images/mateo_blink_1797758886935.jpg";

import annaClosed from "../assets/images/anna_closed_1797758845567.jpg";
import annaMid from "../assets/images/anna_talk_mid_1797758845717.jpg";
import annaOpen from "../assets/images/anna_talk_open_1797758846642.jpg";
import annaBlink from "../assets/images/anna_blink_1797758847464.jpg";

import zahraClosed from "../assets/images/zahra_closed_1797758864109.jpg";
import zahraMid from "../assets/images/zahra_talk_mid_1797758886392.jpg";
import zahraOpen from "../assets/images/zahra_talk_open_1797758885976.jpg";
import zahraBlink from "../assets/images/zahra_blink_1797758887024.jpg";

import elenaClosed from "../assets/images/elena_closed_1797758865368.jpg";
import elenaMid from "../assets/images/elena_talk_mid_1797758904705.jpg";
import elenaOpen from "../assets/images/elena_talk_open_1797758906275.jpg";
import elenaBlink from "../assets/images/elena_blink_1797758906606.jpg";

import claireClosed from "../assets/images/claire_closed_1797758866034.jpg";
import claireMid from "../assets/images/claire_talk_mid_1797758906182.jpg";
import claireOpen from "../assets/images/claire_talk_open_1797758907327.jpg";
import claireBlink from "../assets/images/claire_blink_1797758907984.jpg";

export interface PresenterFrameSet {
  closed: string;
  mid: string;
  open: string;
  blink: string;
  /** CSS object-position tuned so eyes sit comfortably above the bottom dock */
  objectPosition: string;
}

const PRESENTER_FRAMES: Record<string, PresenterFrameSet> = {
  lukas: {
    closed: "/assets/aistudio/image_7ea7fa5a.png",
    mid: lukasMid,
    open: lukasOpen,
    blink: lukasBlink,
    objectPosition: "object-[50%_20%]",
  },
  mateo: {
    closed: mateoClosed,
    mid: mateoMid,
    open: mateoOpen,
    blink: mateoBlink,
    objectPosition: "object-[50%_24%]",
  },
  anna: {
    closed: annaClosed,
    mid: annaMid,
    open: annaOpen,
    blink: annaBlink,
    objectPosition: "object-[50%_18%]",
  },
  zahra: {
    closed: zahraClosed,
    mid: zahraMid,
    open: zahraOpen,
    blink: zahraBlink,
    objectPosition: "object-[50%_22%]",
  },
  elena: {
    closed: elenaClosed,
    mid: elenaMid,
    open: elenaOpen,
    blink: elenaBlink,
    objectPosition: "object-[50%_22%]",
  },
  claire: {
    closed: claireClosed,
    mid: claireMid,
    open: claireOpen,
    blink: claireBlink,
    objectPosition: "object-[50%_24%]",
  },
};

export function getPresenterFrames(
  name: string,
  gender: "male" | "female"
): PresenterFrameSet {
  const key = name.trim().toLowerCase();
  if (PRESENTER_FRAMES[key]) {
    return PRESENTER_FRAMES[key];
  }
  return gender === "female" ? PRESENTER_FRAMES.anna : PRESENTER_FRAMES.lukas;
}
