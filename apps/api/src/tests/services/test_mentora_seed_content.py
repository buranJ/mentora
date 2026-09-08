from pathlib import Path

from scripts.seed_mentora_dev import CAPCUT_COURSE, capcut_lesson_document


def test_capcut_course_has_complete_six_module_structure():
    modules = CAPCUT_COURSE["modules"]

    assert len(modules) == 6
    assert len({module["name"] for module in modules}) == 6
    assert all(module["video"].startswith("https://www.youtube.com/watch?v=") for module in modules)
    assert all(module["topics"] and module["homework"] for module in modules)


def test_capcut_lessons_reference_the_matching_checked_in_cover():
    assets = Path(__file__).resolve().parents[4] / "web/public/course-assets/capcut"

    for module_number, module in enumerate(CAPCUT_COURSE["modules"], start=1):
        document = capcut_lesson_document(module_number, module)
        cover = document["content"][0]

        assert cover["type"] == "blockImage"
        assert cover["attrs"]["unsplash_url"] == f"/course-assets/capcut/{module_number:02d}.png"
        assert (assets / f"{module_number:02d}.png").is_file()
        assert module["homework"] in str(document)
