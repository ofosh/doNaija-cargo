import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiBox, FiChevronDown } from "react-icons/fi";
import { getEstimate } from "../../api";
import { errorMessage } from "../../lib/api";
import type { ShipmentDetails } from "../../lib/types";
import { AppHeader } from "../../components/Navigation";
import { ErrorText, FieldLabel, SectionLabel } from "../../components/primitives";
import { TextField } from "../../components/TextField";
import { AddressField, type AddressValue } from "../../components/AddressField";
import { Button } from "../../components/Button";
import { Sheet, SheetOption } from "../../components/Sheet";

const CARGO_TYPES = ["General Goods", "Electronics", "Documents", "Fragile Items", "Food & Perishables", "Fashion", "Furniture", "Auto Parts"];

export function ShipPage() {
  const navigate = useNavigate();
  const [senderName, setSenderName] = useState("");
  const [pickup, setPickup] = useState<AddressValue>({ address: "" });
  const [receiverName, setReceiverName] = useState("");
  const [delivery, setDelivery] = useState<AddressValue>({ address: "" });
  const [cargoType, setCargoType] = useState("General Goods");
  const [cargoTypeOpen, setCargoTypeOpen] = useState(false);
  const [weight, setWeight] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleGetEstimate = async () => {
    if (!senderName.trim() || !pickup.address.trim() || !receiverName.trim() || !delivery.address.trim()) {
      setError("Please fill in sender, receiver, and both addresses.");
      return;
    }
    setError("");
    const weightKg = parseFloat(weight) || 12.5;
    setLoading(true);
    try {
      const estimate = await getEstimate({
        weightKg,
        insured: false,
        originPlaceId: pickup.placeId,
        destinationPlaceId: delivery.placeId,
      });
      const details: ShipmentDetails = {
        senderName: senderName.trim(),
        pickupAddress: pickup.address.trim(),
        receiverName: receiverName.trim(),
        deliveryAddress: delivery.address.trim(),
        pickupPlaceId: pickup.placeId,
        deliveryPlaceId: delivery.placeId,
        distanceKm: estimate.distanceKm,
        cargoType,
        weightKg,
        dimensions: dimensions.trim() || "—",
        tiers: estimate.tiers,
      };
      navigate("/ship/estimate", { state: details });
    } catch (err) {
      setError(errorMessage(err, "Couldn't get an estimate. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full desk:max-w-[1160px] desk:pt-6">
      <AppHeader />
      <div className="px-4 pb-6 pt-4">
        <h1 className="text-title font-outfit-bold text-ink">Ship Cargo</h1>
        <p className="pt-1 text-subhead font-outfit text-muted">Fill in the details to book your shipment</p>

        <div className="mt-5 desk:flex desk:items-start desk:gap-5">
          <section className="flex flex-col gap-4 rounded-[20px] border-[0.661px] border-[rgba(27,67,50,0.07)] bg-[#EEF1EF] px-4 py-[18px] desk:flex-1">
            <SectionLabel label="SENDER & RECEIVER" />
            <label className="flex flex-col gap-1">
              <FieldLabel variant="brand">SENDER NAME</FieldLabel>
              <TextField placeholder="e.g. Adebayo Okafor" ariaLabel="Sender name" value={senderName} onChange={setSenderName} autoCapitalize="words" />
            </label>
            <div className="flex flex-col gap-1">
              <FieldLabel variant="brand">PICKUP ADDRESS</FieldLabel>
              <AddressField placeholder="Enter pickup location" value={pickup} onChange={setPickup} />
            </div>
            <label className="flex flex-col gap-1">
              <FieldLabel variant="brand">RECEIVER NAME</FieldLabel>
              <TextField placeholder="e.g. Chidi Nwosu" ariaLabel="Receiver name" value={receiverName} onChange={setReceiverName} autoCapitalize="words" />
            </label>
            <div className="flex flex-col gap-1">
              <FieldLabel variant="brand">DELIVERY ADDRESS</FieldLabel>
              <AddressField placeholder="Enter delivery location" value={delivery} onChange={setDelivery} />
            </div>
          </section>

          <section className="mt-[14px] flex flex-col gap-4 rounded-[20px] border-[0.661px] border-[rgba(27,67,50,0.07)] bg-surface px-4 py-[18px] desk:mt-0 desk:flex-1">
            <div className="flex items-center gap-3 border-b-[0.661px] border-[rgba(27,67,50,0.1)] pb-3">
              <FiBox size={22} color="#1B4332" />
              <span className="font-outfit-bold text-[13px] tracking-[0.26px] text-brand">CARGO DETAILS</span>
            </div>

            <div className="flex flex-col gap-1">
              <FieldLabel variant="brand">CARGO TYPE</FieldLabel>
              <button
                type="button"
                onClick={() => setCargoTypeOpen(true)}
                className="pressable flex items-center justify-between rounded-xl border-[1.322px] border-border-brand bg-white px-[14px] py-3"
                aria-haspopup="dialog"
              >
                <span className="text-callout font-outfit text-ink">{cargoType}</span>
                <FiChevronDown size={16} color="#6B7280" />
              </button>
            </div>

            <div className="flex gap-3">
              <label className="flex min-w-0 flex-1 flex-col gap-1">
                <FieldLabel variant="brand">WEIGHT (KG)</FieldLabel>
                <TextField placeholder="e.g. 12.5" ariaLabel="Weight in kilograms" value={weight} onChange={setWeight} inputMode="decimal" />
              </label>
              <label className="flex min-w-0 flex-1 flex-col gap-1">
                <FieldLabel variant="brand">DIMENSIONS</FieldLabel>
                <TextField placeholder="e.g. 40x30x20" ariaLabel="Dimensions" value={dimensions} onChange={setDimensions} />
              </label>
            </div>
          </section>
        </div>

        <ErrorText className="pt-4">{error}</ErrorText>

        <div className="py-5 desk:ml-auto desk:w-[320px]">
          <Button label="Get Estimate" onClick={handleGetEstimate} loading={loading} />
        </div>
      </div>

      <Sheet open={cargoTypeOpen} onClose={() => setCargoTypeOpen(false)} label="Select Cargo Type">
        <h2 className="pb-3 text-headline font-outfit-semibold text-ink">Select Cargo Type</h2>
        {CARGO_TYPES.map((type) => (
          <SheetOption
            key={type}
            label={type}
            selected={type === cargoType}
            onClick={() => {
              setCargoType(type);
              setCargoTypeOpen(false);
            }}
          />
        ))}
      </Sheet>
    </div>
  );
}
