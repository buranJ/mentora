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
        assert cover["attrs"]["unsplash_url"] == f"/course-assets/capcut/{module_number:02d}.webp"
        assert (assets / f"{module_number:02d}.webp").is_file()
        assert module["homework"] in str(document)


def test_generic_courses_store_learnings_as_a_json_list():
    import json

    from scripts.seed_mentora_dev import COURSES, course_learnings

    for spec in COURSES:
        items = json.loads(course_learnings(spec))
        modules = spec[4]

        # One outcome per module plus the final project, each a whole sentence:
        # the web client splits plain strings on commas.
        assert len(items) == len(modules) + 1
        assert all(item["id"] and item["text"] for item in items)
        assert len({item["id"] for item in items}) == len(items)


def test_generic_lessons_render_inline_page_content():
    from scripts.seed_mentora_dev import COURSES, generic_lesson_document

    slug, name, _description, _, modules = COURSES[0]
    module_name, lessons = modules[0]
    document = generic_lesson_document(name, module_name, lessons[0])

    assert document["type"] == "doc"
    assert lessons[0] in str(document)
    assert module_name in str(document)
