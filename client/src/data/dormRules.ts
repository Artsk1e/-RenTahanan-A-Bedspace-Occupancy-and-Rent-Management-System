export interface DormRule {
  code: string;
  description: string;
  highlights?: string[];
}

export const DORM_RULES: DormRule[] = [
  {
    code: '01',
    description:
      'Strictly NO REFUND of deposit or downpayment in case of cancellation of reservation.',
    highlights: ['NO REFUND'],
  },
  {
    code: '02',
    description:
      'Contract of stay shall be by semester. Security deposit is applied to move-out clearance and is refundable upon clearance once all rent, utility, and room inspection obligations are settled.',
    highlights: ['refundable upon clearance'],
  },
  {
    code: '03',
    description:
      'After your length of stay, days will be charged to your deposit on a daily basis.',
  },
  {
    code: '04',
    description:
      "During summer time, we require a payment of 50% for those who won't be having summer classes to ensure reservation of rooms, and full amount for those with summer classes.",
    highlights: ['50%'],
  },
  {
    code: '05',
    description:
      'Cellphone, rice cooker, and laptop are free of charge; other appliances are subject to additional fees.',
  },
  {
    code: '06',
    description:
      'The Management has the right to impose eviction anytime when the rules and regulations are violated.',
  },
  {
    code: '07',
    description:
      'Non-payment of THREE (3) consecutive months is subject to eviction.',
    highlights: ['THREE (3) consecutive months'],
  },
  {
    code: '08',
    description:
      'Strictly no washing of clothes inside the bathroom and toilets; there is a proper designation for washing of clothes on the ground floor. If caught, a penalty of ₱500 will be imposed for the 1st offense, and advised to transfer for the 2nd offense.',
    highlights: ['₱500'],
  },
  {
    code: '09',
    description:
      'If there is damage to the room upon inspection after the length of stay, it will be deducted from the deposit.',
  },
  {
    code: '10',
    description:
      'Any student found guilty of petty thieving from their roommates or dormmates will be immediately evicted from the dormitory.',
  },
  {
    code: '11',
    description:
      'NO cooking, NO smoking, NO gambling, and NO alcoholic drinks allowed inside the dormitory premises. This is to ensure the safety of all inhabitants.',
    highlights: ['NO cooking, NO smoking, NO gambling, and NO alcoholic drinks'],
  },
  {
    code: '12',
    description:
      'This is an exclusive GIRLS dormitory; male relatives, male family members, and male friends are strictly prohibited from going up or staying in the room. Special cases wherein male relatives are helping to carry things to and from the room are allowed with approval from the management.',
    highlights: ['exclusive GIRLS dormitory'],
  },
];