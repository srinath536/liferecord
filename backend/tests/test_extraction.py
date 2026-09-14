import unittest

from app.main import structured_entities


class MedicalExtractionTests(unittest.TestCase):
    def test_extracts_only_values_present_in_the_report_text(self):
        report = """\
        Dr. Jane Rao, City Hospital\n
        Date: 12/08/2026\n
        Diagnosis: Type 2 diabetes mellitus\n
        Allergy: Penicillin\n
        Medication: Metformin 500 mg twice daily\n
        HbA1c: 7.2 %\n
        """
        entities = structured_entities(report)
        self.assertIn("500 mg", entities["dosages"])
        self.assertIn("twice daily", entities["frequencies"])
        self.assertIn("Dr. Jane Rao", entities["doctors"])
        self.assertIn("City Hospital", entities["hospitals"])
        self.assertTrue(any("Penicillin" in item for item in entities["allergies"]))
        self.assertTrue(all(value in report for values in entities.values() for value in values))


if __name__ == "__main__":
    unittest.main()
