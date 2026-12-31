require "json"

# Stops the build at a country of content/data/travels.yml that the map does not know, instead of leaving it out in silence.
class TravelsGenerator < Jekyll::Generator
  def generate(site)
    world = JSON.parse(File.read(File.join(site.source, "assets/data/world.json")))
    known = world["countries"].map { |c| c["name"] }
    unknown = site.data["travels"]["countries"].map { |c| c["name"] } - known
    return if unknown.empty?

    raise "content/data/travels.yml: #{unknown.join(", ")} not on the map. The names are in assets/data/world.json."
  end
end
