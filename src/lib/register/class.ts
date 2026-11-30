export type StudentRecord = {
  id: string;
  rollNumber: number;
  displayName: string;
  firstName: string;
  spokenAs?: string[];
  guardianName: string;
};

/** Fictional class. Nandita Sen is not a student on this register. */
export const CLASS_PROFILE = {
  section: "Class 9-B",
  stage: "Secondary Stage",
  subject: "Science",
  teacherName: "Nandita Sen",
  teacherRole: "TGT Science",
} as const;

/**
 * Fictional Class 9-B, rolls 1–30.
 * The eight original ids stay. Only Aarav is a shared first name.
 */
export const CLASS_STUDENTS: StudentRecord[] = [
  { id: "stu-aisha-qureshi", rollNumber: 1, displayName: "Aisha Qureshi", firstName: "Aisha", guardianName: "Samira Qureshi" },
  { id: "stu-advait-menon", rollNumber: 2, displayName: "Advait Menon", firstName: "Advait", guardianName: "Leela Menon" },
  { id: "stu-anika-bose", rollNumber: 3, displayName: "Anika Bose", firstName: "Anika", guardianName: "Ritam Bose" },
  { id: "stu-aarav-sharma", rollNumber: 4, displayName: "Aarav Sharma", firstName: "Aarav", guardianName: "Neha Sharma" },
  { id: "stu-bhavya-rao", rollNumber: 5, displayName: "Bhavya Rao", firstName: "Bhavya", guardianName: "Suresh Rao" },
  { id: "stu-chirag-malhotra", rollNumber: 6, displayName: "Chirag Malhotra", firstName: "Chirag", guardianName: "Pooja Malhotra" },
  { id: "stu-devika-joshi", rollNumber: 7, displayName: "Devika Joshi", firstName: "Devika", guardianName: "Anil Joshi" },
  { id: "stu-eshan-pillai", rollNumber: 8, displayName: "Eshan Pillai", firstName: "Eshan", guardianName: "Rekha Pillai" },
  { id: "stu-farhan-siddiqui", rollNumber: 9, displayName: "Farhan Siddiqui", firstName: "Farhan", guardianName: "Imran Siddiqui" },
  { id: "stu-gauri-deshmukh", rollNumber: 10, displayName: "Gauri Deshmukh", firstName: "Gauri", guardianName: "Madhav Deshmukh" },
  { id: "stu-harsh-gupta", rollNumber: 11, displayName: "Harsh Gupta", firstName: "Harsh", guardianName: "Seema Gupta" },
  { id: "stu-diya-nair", rollNumber: 12, displayName: "Diya Nair", firstName: "Diya", guardianName: "Kavita Nair" },
  { id: "stu-ira-kapoor", rollNumber: 13, displayName: "Ira Kapoor", firstName: "Ira", guardianName: "Vikram Kapoor" },
  { id: "stu-kabir-mehta", rollNumber: 14, displayName: "Kabir Mehta", firstName: "Kabir", guardianName: "Anita Mehta" },
  { id: "stu-lavanya-krishnan", rollNumber: 15, displayName: "Lavanya Krishnan", firstName: "Lavanya", guardianName: "Ramesh Krishnan" },
  { id: "stu-meera-iyer", rollNumber: 16, displayName: "Meera Iyer", firstName: "Meera", guardianName: "Lakshmi Iyer" },
  { id: "stu-nikhil-banerjee", rollNumber: 17, displayName: "Nikhil Banerjee", firstName: "Nikhil", guardianName: "Debjani Banerjee" },
  { id: "stu-ojas-kulkarni", rollNumber: 18, displayName: "Ojas Kulkarni", firstName: "Ojas", guardianName: "Sunita Kulkarni" },
  { id: "stu-prisha-choudhary", rollNumber: 19, displayName: "Prisha Choudhary", firstName: "Prisha", guardianName: "Manoj Choudhary" },
  { id: "stu-aarav-patel", rollNumber: 20, displayName: "Aarav Patel", firstName: "Aarav", guardianName: "Hetal Patel" },
  { id: "stu-rohan-das", rollNumber: 21, displayName: "Rohan Das", firstName: "Rohan", guardianName: "Partha Das" },
  { id: "stu-sara-khan", rollNumber: 22, displayName: "Sara Khan", firstName: "Sara", guardianName: "Yusuf Khan" },
  { id: "stu-tanvi-bhatt", rollNumber: 23, displayName: "Tanvi Bhatt", firstName: "Tanvi", guardianName: "Nidhi Bhatt" },
  { id: "stu-vihaan-reddy", rollNumber: 24, displayName: "Vihaan Reddy", firstName: "Vihaan", spokenAs: ["Vihan"], guardianName: "Padma Reddy" },
  { id: "stu-yash-agarwal", rollNumber: 25, displayName: "Yash Agarwal", firstName: "Yash", guardianName: "Alok Agarwal" },
  { id: "stu-zara-sheikh", rollNumber: 26, displayName: "Zara Sheikh", firstName: "Zara", guardianName: "Farida Sheikh" },
  { id: "stu-kiara-nambiar", rollNumber: 27, displayName: "Kiara Nambiar", firstName: "Kiara", guardianName: "Thomas Nambiar" },
  { id: "stu-mohit-verma", rollNumber: 28, displayName: "Mohit Verma", firstName: "Mohit", guardianName: "Shalini Verma" },
  { id: "stu-nandini-shetty", rollNumber: 29, displayName: "Nandini Shetty", firstName: "Nandini", guardianName: "Prakash Shetty" },
  { id: "stu-rehan-qadri", rollNumber: 30, displayName: "Rehan Qadri", firstName: "Rehan", guardianName: "Salma Qadri" },
];
