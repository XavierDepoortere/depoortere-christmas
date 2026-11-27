"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Participant } from "../page";

export default function ChristmasIdea({
  participants,
  setParticipants,
}: {
  participants: Participant[];
  setParticipants: React.Dispatch<React.SetStateAction<Participant[]>>;
}) {
  const [selectedParticipant, setSelectedParticipant] = useState<Participant>();
  const [idea1, setIdea1] = useState<string>("");
  const [idea2, setIdea2] = useState<string>("");
  const [idea3, setIdea3] = useState<string>("");

  const handleSave = async () => {
    if (!selectedParticipant) return;

    try {
      const response = await fetch("/api/christmas-gift-ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantId: selectedParticipant.id,
          giftIdea1: idea1,
          giftIdea2: idea2,
          giftIdea3: idea3,
        }),
      });

      if (!response.ok) throw new Error("Erreur");

      const updatedParticipant: Participant = await response.json();

      // 🔹 Vérifie que l'id existe et correspond
      if (updatedParticipant?.id) {
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === updatedParticipant.id ? updatedParticipant : p
          )
        );
      }

      handleClose();
    } catch (err) {
      console.error(err);
    }
  };
  useEffect(() => {
    if (selectedParticipant) {
      setIdea1(selectedParticipant.giftIdea1 || "");
      setIdea2(selectedParticipant.giftIdea2 || "");
      setIdea3(selectedParticipant.giftIdea3 || "");
    }
  }, [selectedParticipant]);
  const handleClose = () => {
    setSelectedParticipant(undefined);
    setIdea1("");
    setIdea2("");
    setIdea3("");
  };

  return (
    <div className="min-h-screen flex items-center justify-center mt-10 scale-[0.9]">
      <div className="max-w-md w-full bg-white">
        <div className="relative">
          {" "}
          <Image src="/idea.jpg" width={450} height={45} alt="" />
          <div
            className="soon absolute text-4xl z-100 top-1/7 left-1/10  md:left-1/10 md:top-1/6
    flex flex-col italic text-black
     font-bold w-75 md:w-90"
          >
            <div className="p-2 space-y-6 ">
              {/* Select Participant */}
              <div>
                <label
                  htmlFor="participant"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  Sélectionner une personne
                </label>
                <select
                  id="participant"
                  value={selectedParticipant?.id ?? ""}
                  onChange={(e) => {
                    const id = (e.target as HTMLSelectElement).value;
                    setSelectedParticipant(
                      id ? participants.find((p) => p.id === id) : undefined
                    );
                  }}
                  className="text-black text-sm w-70 md:w-full px-4 py-2 capitalize border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-700 focus:border-transparent outline-none transition-all"
                >
                  <option value="">-- Choisir --</option>
                  {participants.map((participant) => (
                    <option key={participant.id} value={participant.id}>
                      {participant.name}
                    </option>
                  ))}
                </select>
              </div>
              {selectedParticipant && (
                <div className="space-y-4 animate-fadeIn">
                  <div>
                    <label
                      htmlFor="idea1"
                      className="block text-sm font-medium text-gray-700 mb-2"
                    >
                      🎁 Idée cadeau 1
                    </label>
                    <textarea
                      id="idea1"
                      value={idea1}
                      rows={1}
                      onChange={(e) => setIdea1(e.target.value)}
                      placeholder="Ex: Livre de cuisine"
                      className="w-70 md:w-full px-4 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none transition-all overflow-hidden text-ellipsis"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="idea2"
                      className="block text-sm font-medium text-gray-700 mb-2"
                    >
                      🎁 Idée cadeau 2
                    </label>
                    <textarea
                      id="idea2"
                      value={idea2}
                      rows={2}
                      onChange={(e) => setIdea2(e.target.value)}
                      placeholder="Ex: Livre de cuisine"
                      className="w-70 md:w-full px-4 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none transition-all overflow-hidden text-ellipsis"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="idea3"
                      className="block text-sm font-medium text-gray-700 mb-2"
                    >
                      🎁 Idée cadeau 3
                    </label>
                    <textarea
                      id="idea3"
                      value={idea3}
                      rows={1}
                      onChange={(e) => setIdea3(e.target.value)}
                      placeholder="Ex: Livre de cuisine"
                      className="w-70 md:w-full px-4 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none transition-all overflow-hidden text-ellipsis"
                    />
                  </div>
                  <div className="flex justify-end gap-3 p-3">
                    <button
                      onClick={handleClose}
                      className="px-4 py-2 text-gray-700 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      Annuler
                    </button>
                    <button
                      onClick={handleSave}
                      className="px-4 py-2 text-white text-sm bg-red-600 rounded-lg hover:bg-red-700 transition-colors"
                    >
                      Enregistrer
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
