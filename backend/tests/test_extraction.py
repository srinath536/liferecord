import unittest

from app.clinical_extraction import extract_clinical_facts


class MedicalExtractionTests(unittest.TestCase):
    def test_prescription_labs_and_provenance(self):
        report = """\
        Dr. Jane Rao, City Hospital\n
        Date: 12/08/2026\n
        Diagnosis: Type 2 diabetes mellitus\n
        Allergy: Penicillin\n
        Medication: Metformin 500 mg twice daily\n
        HbA1c: 7.2 %\n
        """
        entities = extract_clinical_facts(report, "report-1", "Blood_Report.pdf", "2026-08-12T00:00:00Z")
        self.assertEqual(entities["document"]["documentType"], "laboratory_report")
        self.assertTrue(any(item["name"] == "Metformin" and item["dose"] == "500 mg" for item in entities["medications"]))
        self.assertTrue(any(item["name"] == "HbA1c" and item["value"] == "7.2" for item in entities["labs"]))
        self.assertEqual(entities["labs"][0]["source"]["reportId"], "report-1")

    def test_negation_is_not_confirmed(self):
        entities = extract_clinical_facts("Assessment: No history of diabetes\nNo known drug allergies", "r", "note.pdf", "now")
        self.assertEqual(entities["diagnoses"][0]["context"], "negated")
        self.assertEqual(entities["allergies"][0]["context"], "negated")


if __name__ == "__main__":
    unittest.main()
