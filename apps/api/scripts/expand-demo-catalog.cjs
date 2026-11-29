const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const rows = [
  {
    "city": "Indore",
    "state": "Madhya Pradesh",
    "locality": "Vijay Nagar",
    "pincode": "452010",
    "latitude": 22.7533,
    "longitude": 75.8937,
    "name": "Palm Court Residences",
    "bhk": 2,
    "areaSqFt": 1120,
    "rent": 26000,
    "images": [
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80"
    ]
  },
  {
    "city": "Indore",
    "state": "Madhya Pradesh",
    "locality": "Nipania",
    "pincode": "452010",
    "latitude": 22.7605,
    "longitude": 75.925,
    "name": "Orchard Park Homes",
    "bhk": 3,
    "areaSqFt": 1680,
    "rent": 39000,
    "images": [
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80"
    ]
  },
  {
    "city": "Bhopal",
    "state": "Madhya Pradesh",
    "locality": "Arera Colony",
    "pincode": "462016",
    "latitude": 23.213,
    "longitude": 77.433,
    "name": "Lakewood Apartments",
    "bhk": 2,
    "areaSqFt": 1180,
    "rent": 24000,
    "images": [
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80"
    ]
  },
  {
    "city": "Pune",
    "state": "Maharashtra",
    "locality": "Baner",
    "pincode": "411045",
    "latitude": 18.559,
    "longitude": 73.786,
    "name": "Sage Terrace",
    "bhk": 3,
    "areaSqFt": 1550,
    "rent": 49000,
    "images": [
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80"
    ]
  },
  {
    "city": "Mumbai",
    "state": "Maharashtra",
    "locality": "Powai",
    "pincode": "400076",
    "latitude": 19.117,
    "longitude": 72.907,
    "name": "Harbour Grove",
    "bhk": 2,
    "areaSqFt": 1050,
    "rent": 75000,
    "images": [
      "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"
    ]
  },
  {
    "city": "Bengaluru",
    "state": "Karnataka",
    "locality": "Whitefield",
    "pincode": "560066",
    "latitude": 12.969,
    "longitude": 77.75,
    "name": "Cedar Lane",
    "bhk": 3,
    "areaSqFt": 1620,
    "rent": 58000,
    "images": [
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80"
    ]
  },
  {
    "city": "Hyderabad",
    "state": "Telangana",
    "locality": "Gachibowli",
    "pincode": "500032",
    "latitude": 17.44,
    "longitude": 78.35,
    "name": "Magnolia Heights",
    "bhk": 2,
    "areaSqFt": 1250,
    "rent": 38000,
    "images": [
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80"
    ]
  },
  {
    "city": "New Delhi",
    "state": "Delhi",
    "locality": "Saket",
    "pincode": "110017",
    "latitude": 28.52,
    "longitude": 77.21,
    "name": "Juniper House",
    "bhk": 3,
    "areaSqFt": 1800,
    "rent": 68000,
    "images": [
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80"
    ]
  },
  {
    "city": "Ahmedabad",
    "state": "Gujarat",
    "locality": "Bodakdev",
    "pincode": "380054",
    "latitude": 23.04,
    "longitude": 72.51,
    "name": "Ivory Courtyard",
    "bhk": 3,
    "areaSqFt": 1650,
    "rent": 34000,
    "images": [
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80"
    ]
  },
  {
    "city": "Jaipur",
    "state": "Rajasthan",
    "locality": "Vaishali Nagar",
    "pincode": "302021",
    "latitude": 26.91,
    "longitude": 75.74,
    "name": "Aravali Garden Villas",
    "bhk": 4,
    "areaSqFt": 2400,
    "rent": 48000,
    "images": [
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80"
    ]
  },
  {
    "city": "Chennai",
    "state": "Tamil Nadu",
    "locality": "Velachery",
    "pincode": "600042",
    "latitude": 12.98,
    "longitude": 80.22,
    "name": "Coral Bay Homes",
    "bhk": 2,
    "areaSqFt": 1080,
    "rent": 32000,
    "images": [
      "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"
    ]
  },
  {
    "city": "Kolkata",
    "state": "West Bengal",
    "locality": "New Town",
    "pincode": "700156",
    "latitude": 22.58,
    "longitude": 88.47,
    "name": "Willow Square",
    "bhk": 3,
    "areaSqFt": 1480,
    "rent": 36000,
    "images": [
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80"
    ]
  }
];
async function main(){
 const owner = await prisma.user.findUnique({where:{email:'arjun.mehta@propertysphere.example'}});
 const broker = await prisma.user.findUnique({where:{email:'kavya.nair@propertysphere.example'}});
 if (!owner || !broker) throw new Error('Demo owner/broker missing');
 for (const [index,r] of rows.entries()) {
  const pid='00000000-0000-4000-8001-'+String(index+1).padStart(12,'0');
  const uid='00000000-0000-4000-8002-'+String(index+1).padStart(12,'0');
  const lid='00000000-0000-4000-8003-'+String(index+1).padStart(12,'0');
  await prisma.$transaction(async tx=>{
   await tx.property.upsert({where:{id:pid},update:{},create:{id:pid,ownerId:owner.id,name:r.name,propertyType:r.bhk===4?'VILLA':'APARTMENT',address:'Illustrative residence, '+r.locality,locality:r.locality,city:r.city,state:r.state,pincode:r.pincode,latitude:r.latitude,longitude:r.longitude,description:'Fictional demonstration residence in '+r.locality+'. Illustrative photographs and sample rental terms; not a real listing. Designed with practical living spaces, natural light and everyday convenience.',amenities:['Covered Parking','Power Backup','Security','Lift','Garden'],images:r.images,valuationInr:r.rent*240,yearBuilt:2023}});
   await tx.unit.upsert({where:{id:uid},update:{},create:{id:uid,propertyId:pid,unitNumber:'DEMO-'+(index+101),floor:3,bhk:r.bhk,bathrooms:r.bhk>=3?3:2,areaSqFt:r.areaSqFt,furnishing:index%2?'Fully Furnished':'Semi-Furnished',monthlyRentInr:r.rent,depositInr:r.rent*2,status:'AVAILABLE'}});
   await tx.listing.upsert({where:{id:lid},update:{},create:{id:lid,unitId:uid,brokerId:broker.id,title:r.bhk+' BHK · '+r.name,summary:'Illustrative rental in '+r.locality+', '+r.city+'. Sample home with '+r.areaSqFt+' sq.ft of living space. Demo listing; photographs are representative.',askingRentInr:r.rent,depositInr:r.rent*2,availableFrom:new Date('2026-12-01T00:00:00Z'),isPublished:true,featured:false}});
  });
 }
 console.log('Demo marketplace catalog initialized: '+rows.length+' entries.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>prisma.$disconnect());
