"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Participant } from "../page";

export default function ChristmasParticipantsPage({
  participants,
}: {
  participants: Participant[];
}) {
  return (
    <div className="min-h-screen p-4 flex items-center justify-center scale-[0.9] mt-10">
      <div className="max-w-md w-full bg-white rounded-2xl">
        <div className="relative">
          {" "}
          <Image src="/participant.jpg" width={700} height={45} alt="" />
          <div
            className="soon absolute text-4xl z-100 top-4/16 md:left-1/10 left-1/10  
    flex flex-col italic bg-gradient-to-r from-yellow-300 via-yellow-500 to-yellow-300 
    text-transparent bg-clip-text font-bold"
          >
            <div className="md:space-y-2 space-y-1.5">
              {participants.map((participant, index) => (
                <div
                  key={participant.id}
                  className="flex items-center md:gap-28 gap-16  "
                >
                  <div className="flex items-center justify-center md:w-10 md:h-10 w-5 h-5 bg-gradient-to-br from-red-500 to-green-500 rounded-full text-white font-bold text-sm md:text-3xl">
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <p className="text-lg font-semibold text-gray-800 capitalize">
                      {participant.name}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
