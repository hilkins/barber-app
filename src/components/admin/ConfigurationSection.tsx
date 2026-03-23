import BarbersSection from "./BarbersSection";
import ServicesSection from "./ServicesSection";
import LoyaltyRewardsSection from "./LoyaltyRewardsSection";
import SettingsSection from "./SettingsSection";

type Props = {
  salonId: string;
  barbers: any[];
  nonBarberUsers: any[];
  services: any[];
  rewards: any[];
  salon: any;
};

export default function ConfigurationSection({
  salonId,
  barbers,
  nonBarberUsers,
  services,
  rewards,
  salon,
}: Props) {
  return (
    <div className="space-y-16">
      <BarbersSection
        salonId={salonId}
        barbers={barbers}
        nonBarberUsers={nonBarberUsers}
      />
      <ServicesSection salonId={salonId} services={services} />
      <LoyaltyRewardsSection salonId={salonId} rewards={rewards} />
      <SettingsSection salon={salon} />
    </div>
  );
}
